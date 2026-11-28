<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClubEvent extends Model
{
    protected $table = 'events';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime'];
    }

    public function recipients()
    {
        return $this->belongsToMany(User::class, 'event_recipients', 'event_id');
    }

    public function bookings()
    {
        return $this->belongsToMany(User::class, 'event_bookings', 'event_id');
    }

    public function scopeVisibleTo($q, User $user)
    {
        return $q->where(fn ($q) => $q->doesntHave('recipients')->orWhereHas('recipients', fn ($r) => $r->where('users.id', $user->id)));
    }
}
