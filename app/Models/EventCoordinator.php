<?php

namespace App\Models;

use Database\Factories\EventCoordinatorFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One coordinator of an event. The photo is stored on the public disk, like event photos.
 */
class EventCoordinator extends Model
{
    /** @use HasFactory<EventCoordinatorFactory> */
    use HasFactory;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['translations' => 'array'];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(ClubEvent::class, 'event_id');
    }

    /**
     * The role and the description in a language, falling back to French when not translated.
     *
     * @return array{role: string, description: string}
     */
    public function localized(string $locale): array
    {
        $texts = $this->translations[$locale] ?? [];
        $french = $this->translations['fr'] ?? [];

        return [
            'role' => (string) (filled($texts['role'] ?? null) ? $texts['role'] : ($french['role'] ?? '')),
            'description' => (string) (filled($texts['description'] ?? null) ? $texts['description'] : ($french['description'] ?? '')),
        ];
    }
}
