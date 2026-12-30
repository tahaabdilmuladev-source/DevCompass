<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DevCompassController;
use App\Http\Controllers\Api\TargetController;
use App\Http\Controllers\Api\UniversityController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');

Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'me']);
    Route::patch('/user/preferences', [AuthController::class, 'updatePreferences']);

    Route::get('/targets', [TargetController::class, 'index']);
    Route::post('/targets', [TargetController::class, 'store']);
    Route::delete('/targets/{target}', [TargetController::class, 'destroy']);
});

Route::post('/ai/analyze', [AiController::class, 'analyze'])->middleware('throttle:ai');
Route::post('/ai/recommend', [AiController::class, 'recommend'])->middleware('throttle:ai');
Route::post('/ai/parse-cv', [AiController::class, 'parseCv'])->middleware(['auth:sanctum', 'throttle:ai']);

Route::get('/rankings', [DevCompassController::class, 'getRankings'])->middleware('throttle:60,1');
Route::get('/universities', [UniversityController::class, 'index'])->middleware('throttle:60,1');
Route::get('/landing', [DevCompassController::class, 'landing'])->middleware('throttle:60,1');

// Admin surface — sanctum token AND is_admin flag required (403 otherwise).
Route::middleware(['auth:sanctum', 'admin'])->prefix('admin')->group(function () {
    Route::get('/stats', [AdminController::class, 'stats']);
});
