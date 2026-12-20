<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RankingsCacheTest extends TestCase
{
    use RefreshDatabase;

    public function test_rankings_payload_is_served_from_cache(): void
    {
        $first = $this->getJson('/api/rankings')->assertOk()->json();
        $this->assertArrayHasKey('data', $first);
        $this->assertTrue(Cache::has('devcompass.rankings.v1'));

        // Second request must be a pure cache hit — no DB queries at all.
        DB::flushQueryLog();
        DB::enableQueryLog();
        $second = $this->getJson('/api/rankings')->assertOk()->json();

        $this->assertSame($first, $second);
        $this->assertCount(0, DB::getQueryLog());
    }

    public function test_rankings_cache_expires_and_recomputes(): void
    {
        $this->getJson('/api/rankings')->assertOk();
        $this->assertTrue(Cache::has('devcompass.rankings.v1'));

        // Simulate TTL expiry — the next call recomputes from the database.
        Cache::forget('devcompass.rankings.v1');
        $this->getJson('/api/rankings')->assertOk();
        $this->assertTrue(Cache::has('devcompass.rankings.v1'));
    }
}
