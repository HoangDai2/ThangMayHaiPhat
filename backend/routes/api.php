<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\ArticleController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\BannerController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\PromotionController;
use App\Http\Controllers\FaqController;
use App\Http\Controllers\DatabaseBackupController;

// Authentication routes
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/admin/database-backup', [DatabaseBackupController::class, 'download'])->middleware('throttle:5,1');
    
    // Upload image (support both /admin and /haiphat paths)
    Route::post('/upload', [UploadController::class, 'store'])->middleware('permission:manage-images');
    Route::post('/admin/upload', [UploadController::class, 'store'])->middleware('permission:manage-images');
    Route::get('/admin/images', [UploadController::class, 'index'])->middleware('permission:manage-images');
    Route::post('/admin/images/delete', [UploadController::class, 'destroy'])->middleware('permission:manage-images');
    Route::post('/admin/images/rename', [UploadController::class, 'rename'])->middleware('permission:manage-images');

    Route::post('/haiphat/upload', [UploadController::class, 'store'])->middleware('permission:manage-images');
    Route::get('/haiphat/images', [UploadController::class, 'index'])->middleware('permission:manage-images');
    Route::post('/haiphat/images/delete', [UploadController::class, 'destroy'])->middleware('permission:manage-images');
    Route::post('/haiphat/images/rename', [UploadController::class, 'rename'])->middleware('permission:manage-images');

    // Permissions list for Admin
    Route::get('/permissions', [App\Http\Controllers\PermissionController::class, 'index'])->middleware('permission:manage-users');

    // Admin CRUD routes with Permissions
    Route::apiResource('projects', ProjectController::class)->middleware('permission:manage-projects');
    Route::apiResource('products', ProductController::class)->middleware('permission:manage-products');
    Route::apiResource('services', ServiceController::class)->middleware('permission:manage-services');
    Route::apiResource('articles', ArticleController::class)->middleware('permission:manage-articles');
    Route::apiResource('reviews', ReviewController::class)->middleware('permission:manage-reviews');
    Route::apiResource('banners', BannerController::class)->middleware('permission:manage-banners');
    
    // Roles and Users are managed by Admin or users with 'manage-users' permission
    Route::apiResource('roles', RoleController::class)->middleware('permission:manage-users');
    Route::apiResource('users', UserController::class)->middleware('permission:manage-users');
    
    Route::apiResource('contacts', App\Http\Controllers\ContactController::class)->middleware('permission:manage-contacts');
    Route::apiResource('promotions', PromotionController::class)->middleware('permission:manage-promotions');
    Route::apiResource('faqs', FaqController::class)->middleware('permission:manage-faqs');
    Route::put('/settings', [App\Http\Controllers\SiteSettingController::class, 'update'])->middleware('permission:manage-settings');

    // Bitrix Data API for Admin (support both admin/bitrix and haiphat/bitrix)
    foreach (['admin/bitrix', 'haiphat/bitrix'] as $bitrixPrefix) {
        Route::prefix($bitrixPrefix)->middleware('permission:manage-projects')->group(function () {
            Route::get('projects', [App\Http\Controllers\Api\BitrixDataController::class, 'getProjects']);
            Route::post('projects/{id}/sync', [App\Http\Controllers\Api\BitrixDataController::class, 'syncProject']);
            Route::post('sync', [App\Http\Controllers\Api\BitrixDataController::class, 'syncAll']);
            Route::get('sync/status', [App\Http\Controllers\Api\BitrixDataController::class, 'getSyncStatus']);
            Route::get('tasks', [App\Http\Controllers\Api\BitrixDataController::class, 'getTasks']);
            Route::get('tasks/{id}', [App\Http\Controllers\Api\BitrixDataController::class, 'getTaskDetails']);
            Route::get('users', [App\Http\Controllers\Api\BitrixDataController::class, 'getUsers']);
            Route::get('customers', [App\Http\Controllers\Api\BitrixDataController::class, 'getCustomers']);
        });
    }
});

// Public read-only routes (if needed by the frontend)
Route::get('/public/projects', [ProjectController::class, 'index']);
Route::get('/public/products', [ProductController::class, 'index']);
Route::get('/public/services', [ServiceController::class, 'index']);
Route::get('/public/articles', [ArticleController::class, 'index']);
Route::get('/public/reviews', [ReviewController::class, 'index']);
Route::post('/public/reviews', [ReviewController::class, 'store'])->middleware('throttle:10,1');
Route::get('/public/banners', [BannerController::class, 'index']);
Route::post('/public/contacts', [App\Http\Controllers\ContactController::class, 'store'])->middleware('throttle:10,1');
Route::get('/public/promotions/active', [PromotionController::class, 'getActive']);
Route::get('/public/faqs', [FaqController::class, 'publicIndex']);
Route::get('/public/settings', [App\Http\Controllers\SiteSettingController::class, 'publicIndex']);

// Bitrix Outbound Webhook
Route::post('/bitrix/webhook', [App\Http\Controllers\Api\BitrixWebhookController::class, 'handle']);
