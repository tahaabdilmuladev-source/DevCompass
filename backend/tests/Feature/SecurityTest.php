<?php

namespace Tests\Feature;

use App\Models\SavedTarget;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    private function user(array $attrs = []): User
    {
        return User::create(array_merge([
            'name' => 'Test User',
            'email' => 'user'.fake()->unique()->numberBetween(1, 99999).'@test.dev',
            'password' => 'password123',
        ], $attrs));
    }

    private function authed(User $user): static
    {
        // The sanctum RequestGuard memoizes the resolved user per test — flush
        // guards so a second authed() call in one test can't reuse user #1.
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('test')->plainTextToken);
    }

    // ---- Auth ----

    public function test_unauthenticated_requests_are_rejected(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson('/api/targets')->assertUnauthorized();
        $this->getJson('/api/admin/stats')->assertUnauthorized();
        $this->deleteJson('/api/targets/1')->assertUnauthorized();
    }

    public function test_admin_stats_require_admin_role(): void
    {
        $user = $this->user();

        $this->authed($user)->getJson('/api/admin/stats')->assertForbidden();

        $admin = $this->user();
        $admin->forceFill(['is_admin' => true])->save(); // bypass fillable — simulates DB-level flag
        $this->authed($admin)->getJson('/api/admin/stats')->assertOk()
            ->assertJsonStructure(['data' => ['users', 'admins', 'saved_targets', 'universities', 'countries']]);
    }

    public function test_register_strips_privilege_fields(): void
    {
        $res = $this->postJson('/api/auth/register', [
            'name' => 'New Dev',
            'email' => 'new@test.dev',
            'password' => 'password123',
            'is_admin' => true,
            'role' => 'admin',
            'persona' => 'student',
        ]);

        $res->assertCreated();
        $created = User::where('email', 'new@test.dev')->firstOrFail();
        $this->assertFalse($created->is_admin); // freshly loaded → boolean cast
        $this->assertSame('student', $res->json('user.persona'));
        $this->assertDatabaseHas('users', ['email' => 'new@test.dev', 'is_admin' => false]);
    }

    public function test_register_rejects_invalid_persona_and_weak_password(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Bad', 'email' => 'bad@test.dev', 'password' => 'password123', 'persona' => 'superadmin',
        ])->assertUnprocessable();

        $this->postJson('/api/auth/register', [
            'name' => 'Bad', 'email' => 'bad2@test.dev', 'password' => 'short',
        ])->assertUnprocessable();
    }

    public function test_login_throttles_after_repeated_failures(): void
    {
        $this->user(['email' => 'victim@test.dev']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', [
                'email' => 'victim@test.dev', 'password' => 'wrong-password',
            ])->assertUnprocessable();
        }

        // 6th attempt from the same IP+account pair is rate-limited.
        $this->postJson('/api/auth/login', [
            'email' => 'victim@test.dev', 'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_logout_revokes_only_the_current_token(): void
    {
        $user = $this->user();
        $tokenA = $user->createToken('session-a')->plainTextToken;
        $tokenB = $user->createToken('session-b')->plainTextToken;

        $this->withToken($tokenA)->postJson('/api/auth/logout')->assertOk();

        // Token A is dead; token B (other session) must still work.
        $this->app['auth']->forgetGuards();
        $this->withToken($tokenA)->getJson('/api/user')->assertUnauthorized();

        $this->app['auth']->forgetGuards();
        $this->withToken($tokenB)->getJson('/api/user')->assertOk();
    }

    public function test_landing_endpoint_returns_public_aggregate_shape(): void
    {
        $this->getJson('/api/landing')->assertOk()
            ->assertJsonStructure(['countries', 'universities', 'records', 'savedTargets', 'countryCount']);
    }

    // ---- IDOR / ownership ----

    public function test_user_cannot_read_or_delete_others_targets(): void
    {
        $owner = $this->user();
        $intruder = $this->user();
        $target = SavedTarget::create([
            'user_id' => $owner->id,
            'target_type' => 'country',
            'target_key' => 'CHE',
            'payload' => ['country' => 'Switzerland'],
        ]);

        // Index only returns own rows.
        $this->authed($intruder)->getJson('/api/targets')
            ->assertOk()->assertJsonCount(0, 'data');

        // Route-model binding + explicit ownership check → 403.
        $this->authed($intruder)->deleteJson("/api/targets/{$target->id}")->assertForbidden();
        $this->assertDatabaseHas('saved_targets', ['id' => $target->id]);

        // Owner can delete.
        $this->authed($owner)->deleteJson("/api/targets/{$target->id}")->assertOk();
        $this->assertDatabaseMissing('saved_targets', ['id' => $target->id]);
    }

    public function test_target_store_ignores_client_supplied_user_id(): void
    {
        $user = $this->user();
        $other = $this->user();

        $this->authed($user)->postJson('/api/targets', [
            'user_id' => $other->id,
            'target_type' => 'country',
            'target_key' => 'DEU',
            'payload' => ['country' => 'Germany'],
        ])->assertCreated();

        $this->assertDatabaseHas('saved_targets', ['user_id' => $user->id, 'target_key' => 'DEU']);
        $this->assertDatabaseMissing('saved_targets', ['user_id' => $other->id]);
    }

    public function test_target_store_validates_target_type_enum(): void
    {
        $user = $this->user();

        $this->authed($user)->postJson('/api/targets', [
            'target_type' => 'hacked', 'target_key' => 'x',
        ])->assertUnprocessable();
    }

    // ---- AI proxy / rate limiting ----

    public function test_ai_endpoints_are_rate_limited(): void
    {
        Http::fake(); // never hit the real Gemini API in tests
        $payload = ['country' => 'Switzerland', 'persona' => 'developer'];

        // Guests: strict 5/min per IP.
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/ai/analyze', $payload)->assertOk();
        }
        $this->postJson('/api/ai/analyze', $payload)->assertStatus(429);

        // Authenticated users: 30/min per user, independent of the guest IP bucket.
        $user = $this->user();
        $token = $user->createToken('ai-test')->plainTextToken;
        for ($i = 0; $i < 30; $i++) {
            $this->withToken($token)->postJson('/api/ai/analyze', $payload)->assertOk();
        }
        $this->withToken($token)->postJson('/api/ai/analyze', $payload)->assertStatus(429);
    }

    public function test_gemini_key_is_sent_as_header_not_query_param(): void
    {
        config(['services.gemini.key' => 'test-secret-key']);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => '{"summary":"s","verdict":"Balanced","highlights":["a","b","c"],"tradeoff":"t","next_step":"n"}']]],
                ]],
            ], 200),
        ]);

        $this->postJson('/api/ai/analyze', [
            'country' => 'Switzerland', 'persona' => 'developer',
        ])->assertOk()->assertJsonPath('source', 'gemini');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'generateContent')
                && ! str_contains($request->url(), 'key=')
                && $request->hasHeader('x-goog-api-key', 'test-secret-key');
        });
    }

    public function test_ai_analyze_validates_payload(): void
    {
        Http::fake();
        $this->postJson('/api/ai/analyze', ['country' => str_repeat('x', 300)])->assertUnprocessable();
        $this->postJson('/api/ai/analyze', ['persona' => 'hacker'])->assertUnprocessable();
    }

    // ---- Mass-assignment / preferences ----

    public function test_preferences_update_cannot_escalate_privileges(): void
    {
        $user = $this->user();

        $this->authed($user)->patchJson('/api/user/preferences', [
            'is_admin' => true,
            'persona' => 'student',
            'calibration_prefs' => ['budget' => 20000],
        ])->assertOk();

        $fresh = $user->fresh();
        $this->assertFalse((bool) $fresh->is_admin);
        $this->assertSame('student', $fresh->persona);
    }
}
