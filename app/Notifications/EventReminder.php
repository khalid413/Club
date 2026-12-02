<?php

namespace App\Notifications;

use App\Models\ClubEvent;

class EventReminder extends ClubNotification
{
    public function __construct(public ClubEvent $event) {}

    public function kind(): string
    {
        return 'event.reminder';
    }

    public function page(): string
    {
        return 'events';
    }

    protected function text(string $locale): array
    {
        $time = $this->clubDate($this->event->starts_at, $locale, 'HH:mm');
        $place = $this->event->location ? ' · '.$this->event->location : '';

        return [
            'title' => ['fr' => 'Rappel : c’est demain', 'ar' => 'تذكير: النشاط غداً', 'en' => 'Reminder: it’s tomorrow'][$locale],
            'body' => $this->event->localized($locale)['title'].' · '.$time.$place,
        ];
    }
}
