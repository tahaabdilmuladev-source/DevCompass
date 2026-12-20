<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Login attempts: 5/min per IP+account pair — throttles credential stuffing.
        RateLimiter::for('login', function (Request $request) {
            $email = strtolower((string) $request->input('email'));

            return Limit::perMinute(5)->by($request->ip().'|'.$email);
        });

        // AI endpoints are public (landing demo) but guests are expensive:
        // 5/min per IP for anonymous callers; authenticated users (resolved
        // from the optional Sanctum bearer token) get 30/min per user.
        RateLimiter::for('ai', function (Request $request) {
            $user = $request->user();

            if (! $user && $token = $request->bearerToken()) {
                $user = \Laravel\Sanctum\PersonalAccessToken::findToken($token)?->tokenable;
            }

            return $user
                ? Limit::perMinute(30)->by('ai|user|'.$user->id)
                : Limit::perMinute(5)->by('ai|ip|'.$request->ip());
        });
    }
}
