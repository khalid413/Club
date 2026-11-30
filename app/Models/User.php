<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use NotificationChannels\WebPush\HasPushSubscriptions;

class User extends Authenticatable
{
    use HasFactory, HasPushSubscriptions, Notifiable;

    protected $guarded = ['id'];

    protected $hidden = ['password', 'remember_token', 'qr_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed'];
    }

    public function ticket(): array
    {
        return ['token' => $this->qr_token, 'name' => $this->name, 'email' => $this->email, 'phone' => $this->phone];
    }
}
