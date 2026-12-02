<?php

namespace App\Notifications;

use App\Models\ClubEvent;

/**
 * Announces a new event: to every active member, or as an invitation to the selected members.
 */
class EventPublished extends ClubNotification
{
    public function __construct(public ClubEvent $event, public bool $invitation = false) {}

    public function kind(): string
    {
        return 'event.published';
    }

    public function page(): string
    {
        return 'events';
    }

    protected function text(string $locale): array
    {
        $when = $this->event->starts_at
            ? $this->clubDate($this->event->starts_at, $locale, 'dddd D MMMM, HH:mm')
            : ['fr' => 'Date à venir', 'ar' => 'الموعد قريباً', 'en' => 'Date coming soon'][$locale];
        $title = $this->invitation
            ? ['fr' => 'Tu es invité(e) à un événement', 'ar' => 'أنت مدعو إلى فعالية', 'en' => 'You are invited to an event'][$locale]
            : ['fr' => 'Nouvel événement', 'ar' => 'فعالية جديدة', 'en' => 'New event'][$locale];

        return [
            'title' => $title,
            'body' => $this->event->localized($locale)['title'].' · '.$when,
        ];
    }
}
