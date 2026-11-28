<?php

use App\Http\Controllers\ClubController as C;
use App\Http\Middleware\ActiveMember;
use App\Http\Middleware\Administrator;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function () {
    Route::post('register', [C::class, 'register'])->middleware('throttle:5,1');
    Route::post('login', [C::class, 'login'])->middleware('throttle:10,1');
    Route::middleware(['auth', ActiveMember::class])->group(function () {
        Route::get('me', [C::class, 'me']);
        Route::post('logout', [C::class, 'logout']);
        Route::get('events', [C::class, 'events']);
        Route::post('events/{event}/book', [C::class, 'book']);
        Route::prefix('admin')->middleware(Administrator::class)->group(function () {
            Route::get('users', [C::class, 'users']);
            Route::patch('users/{user}', [C::class, 'updateUser']);
            Route::post('scan', [C::class, 'scan'])->middleware('throttle:120,1');
            Route::get('attendance', [C::class, 'attendance']);
            Route::post('events', [C::class, 'saveEvent']);
            Route::post('events/{event}', [C::class, 'saveEvent']);
            Route::delete('events/{event}', [C::class, 'deleteEvent']);
        });
    });
});
Route::get('/{path?}', fn () => view('app'))->where('path','^(?!api(?:/|$)).*')->name('login');
