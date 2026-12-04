<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

Artisan::command('club:admin', function () {
    $data = ['name' => $this->ask('Full name'), 'email' => $this->ask('Email address'), 'phone' => $this->ask('Phone number (international format)'), 'password' => $this->secret('Password (at least 12 characters)')];
    $validator = Validator::make($data, ['name' => 'required|string|max:120', 'email' => 'required|email|unique:users', 'phone' => ['required', 'regex:/^\+?[0-9]{8,15}$/', 'unique:users'], 'password' => 'required|string|min:12']);
    if ($validator->fails()) {
        foreach ($validator->errors()->all() as $error) {
            $this->error($error);
        }

        return 1;
    }
    User::create([...$data, 'role' => 'admin', 'status' => 'active', 'qr_token' => (string) Str::uuid()]);
    $this->info('Administrator created. You can now sign in.');
})->purpose('Create a club administrator securely');

Schedule::command('club:send-event-reminders')->hourlyAt(0)->between('18:00', '21:00')->timezone(config('app.timezone'))->withoutOverlapping();

Schedule::command('club:settle-absences')->dailyAt('03:00')->timezone(config('app.timezone'))->withoutOverlapping();
