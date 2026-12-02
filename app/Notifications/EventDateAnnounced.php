<?php

namespace App\Notifications;

use App\Models\ClubEvent;

/**
 * Sent when an event announced as "coming soon" gets its date.
 */
class EventDateAnnounced extends ClubNotification
{
    public function __construct(public ClubEvent $event) {}

    public function kind(): string
    {
        return 'event.dated';
    }

    public function page(): string
    {
        return 'events';
    }

    protected function text(string $locale): array
    {
        return [
            'title' => ['fr' => 'Date annoncée', 'ar' => 'تم تحديد الموعد', 'en' => 'Date announced'][$locale],
            'body' => $this->event->localized($locale)['title'].' · '.$this->clubDate($this->event->starts_at, $locale, 'dddd D MMMM, HH:mm'),
        ];
    }
}
