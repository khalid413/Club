<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use NotificationChannels\WebPush\HasPushSubscriptions;

class User extends Authenticatable
{
    use HasFactory, HasPushSubscriptions, Notifiable;

    protected $guarded = ['id'];

    protected $hidden = ['password', 'remember_token', 'qr_token', 'claim_hash', 'welcome_password', 'welcome_password_expires_at'];

    public const ADMIN_ROLES = ['admin', 'super_admin'];

    /**
     * An administrator or a super administrator: everyone who manages the club.
     */
    public function isAdministrator(): bool
    {
        return in_array($this->role, self::ADMIN_ROLES, true);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    protected static function booted(): void
    {
        static::creating(function (User $user): void {
            $user->qr_token ??= (string) Str::uuid();
        });
    }

    protected function casts(): array
    {
        return ['password' => 'hashed', 'welcome_password_expires_at' => 'datetime'];
    }

    public function ticket(): array
    {
        return ['token' => $this->qr_token, 'name' => $this->name, 'email' => $this->email, 'phone' => $this->phone];
    }
}
