<?php

use App\Http\Controllers\AbsenceController as Absences;
use App\Http\Controllers\ClubController as C;
use App\Http\Controllers\CommunityController as Community;
use App\Http\Controllers\NotificationController as Notifications;
use App\Http\Controllers\PublicSiteController as Site;
use App\Http\Controllers\SiteCommentController as Comments;
use App\Http\Middleware\ActiveMember;
use App\Http\Middleware\Administrator;
use App\Http\Middleware\ClubStaff;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function () {
    Route::get('public/site', [Site::class, 'index']);
    Route::get('public/news/{slug}/comments', [Comments::class, 'index'])->where('slug', '[a-z0-9-]+');
    Route::post('register', [C::class, 'register'])->middleware('throttle:5,1');
    Route::post('login', [C::class, 'login'])->middleware('throttle:10,1');
    Route::middleware(['auth', ActiveMember::class])->group(function () {
        Route::get('me', [C::class, 'me']);
        Route::post('public/news/{slug}/comments', [Comments::class, 'store'])->where('slug', '[a-z0-9-]+')->middleware('throttle:6,1');
        Route::post('logout', [C::class, 'logout']);
        Route::post('profile', [C::class, 'updateProfile'])->middleware('throttle:20,1');
        Route::put('profile/password', [C::class, 'changePassword'])->middleware('throttle:6,1');
        Route::get('events', [C::class, 'events']);
        Route::post('events/{event}/book', [C::class, 'book']);
        Route::get('members/{user}/history', [Community::class, 'history']);
        Route::get('complaints', [Community::class, 'complaints']);
        Route::get('notifications', [Notifications::class, 'index']);
        Route::post('notifications/read', [Notifications::class, 'read']);
        Route::post('push-subscriptions', [Notifications::class, 'subscribe'])->middleware('throttle:20,1');
        Route::delete('push-subscriptions', [Notifications::class, 'unsubscribe']);
        Route::get('absences', [Absences::class, 'mine']);
        Route::post('absences', [Absences::class, 'justify'])->middleware('throttle:20,1');
        Route::delete('absences/{absence}', [Absences::class, 'withdraw']);
        Route::post('complaints', [Community::class, 'complain'])->middleware('throttle:10,1');
        Route::prefix('admin')->middleware(ClubStaff::class)->group(function () {
            Route::get('users', [Community::class, 'users']);
            Route::get('norms', [Community::class, 'norms']);
            Route::post('users/{user}/awards', [Community::class, 'award']);
            Route::post('users/{user}/remarks', [Community::class, 'remark']);
            Route::post('scan', [C::class, 'scan'])->middleware('throttle:120,1');
            Route::get('attendance', [C::class, 'attendance']);
            Route::post('meetings', [Absences::class, 'open']);
            Route::post('meetings/{meeting}/close', [Absences::class, 'close']);
            Route::post('meetings/{meeting}/reopen', [Absences::class, 'reopen']);
            Route::patch('absences/{absence}', [Absences::class, 'review']);
        });
        Route::prefix('admin')->middleware([ClubStaff::class, Administrator::class])->group(function () {
            Route::get('site', [Site::class, 'manage']);
            Route::put('site/profile', [Site::class, 'saveProfile']);
            Route::post('site/content', [Site::class, 'save']);
            Route::patch('site/content/{content}', [Site::class, 'save']);
            Route::delete('site/content/{content}', [Site::class, 'destroy']);
            Route::post('site/content/{content}/photos', [Site::class, 'upload']);
            Route::patch('site/content/{content}/photos/{photo}', [Site::class, 'updatePhoto']);
            Route::delete('site/content/{content}/photos/{photo}', [Site::class, 'removePhoto']);
            Route::get('site/content/{content}/comments', [Comments::class, 'adminIndex']);
            Route::patch('site/comments/{comment}', [Comments::class, 'update']);
            Route::delete('site/comments/{comment}', [Comments::class, 'destroy']);
            Route::patch('users/{user}/role', [Community::class, 'role']);
            Route::post('users/{user}/reactivate', [Community::class, 'reactivate']);
            Route::post('norms', [Community::class, 'saveNorm']);
            Route::patch('norms/{norm}', [Community::class, 'saveNorm']);
            Route::patch('complaints/{complaint}', [Community::class, 'reply']);
            Route::patch('users/{user}', [C::class, 'updateUser']);
            Route::post('events', [C::class, 'saveEvent']);
            Route::post('events/{event}', [C::class, 'saveEvent']);
            Route::delete('events/{event}', [C::class, 'deleteEvent']);
        });
    });
});
Route::get('/space/{path?}', fn () => view('app'))->where('path', '.*')->name('login');
Route::get('/site-media/{photo}', [Site::class, 'media'])->whereNumber('photo')->name('site.media');
Route::get('/sitemap.xml', [Site::class, 'sitemap'])->name('site.sitemap');
Route::get('/robots.txt', [Site::class, 'robots'])->name('site.robots');
Route::get('/', [Site::class, 'page'])->name('site.home');
Route::get('/{section}/{slug?}', [Site::class, 'page'])->where('section', 'about|programs|activities|albums|news|contact|privacy')->where('slug', '[a-z0-9-]+')->name('site.page');
