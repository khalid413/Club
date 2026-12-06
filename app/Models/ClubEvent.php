<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ClubEvent extends Model
{
    protected $table = 'events';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'translations' => 'array'];
    }

    public function recipients()
    {
        return $this->belongsToMany(User::class, 'event_recipients', 'event_id');
    }

    public function bookings()
    {
        return $this->belongsToMany(User::class, 'event_bookings', 'event_id');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(EventPhoto::class, 'event_id')->orderBy('position')->orderBy('id');
    }

    public function coordinators(): HasMany
    {
        return $this->hasMany(EventCoordinator::class, 'event_id')->orderBy('position')->orderBy('id');
    }

    /**
     * The title and description in a language. The French texts are always filled in; Arabic and
     * English fall back to them for whatever has not been translated.
     *
     * @return array{title: string, description: string}
     */
    public function localized(string $locale): array
    {
        $texts = $this->translations[$locale] ?? [];

        return [
            'title' => filled($texts['title'] ?? null) ? $texts['title'] : $this->title,
            'description' => filled($texts['description'] ?? null) ? $texts['description'] : (string) $this->description,
        ];
    }

    public function scopeVisibleTo($q, User $user)
    {
        return $q->where(fn ($q) => $q->doesntHave('recipients')->orWhereHas('recipients', fn ($r) => $r->where('users.id', $user->id)));
    }
}
