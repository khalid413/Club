<?php

namespace App\Notifications;

use App\Models\ClubEvent;

class EventPublished extends ClubNotification
{
    public function __construct(public ClubEvent $event) {}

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

        return [
            'title' => ['fr' => 'Nouvelle activité', 'ar' => 'نشاط جديد', 'en' => 'New activity'][$locale],
            'body' => $this->event->title.' · '.$when,
        ];
    }
}
