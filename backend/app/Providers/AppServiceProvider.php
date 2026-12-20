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

        // AI endpoints: 30/min per IP (public) — guests share the IP bucket,
        // authenticated users additionally get per-user isolation below.
        RateLimiter::for('ai', function (Request $request) {
            $key = $request->user()?->id ?: 'ip:'.$request->ip();

            return Limit::perMinute(30)->by('ai|'.$key);
        });
    }
}
