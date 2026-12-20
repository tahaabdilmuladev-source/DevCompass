<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'no-referrer');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        // API responses are JSON-only — forbid everything else from this origin context.
        if ($request->is('api/*')) {
            $response->headers->set('Content-Security-Policy', "default-src 'none'; img-src data:; frame-ancestors 'none'; base-uri 'none'");
        }

        return $response;
    }
}
