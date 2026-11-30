<?php

namespace App\Notifications;

class FeedbackReceived extends ClubNotification
{
    public function __construct(public string $memberName, public string $subject) {}

    public function kind(): string
    {
        return 'feedback.received';
    }

    public function page(): string
    {
        return 'complaints';
    }

    protected function text(string $locale): array
    {
        return [
            'title' => ['fr' => 'Nouvelle réclamation', 'ar' => 'ملاحظة جديدة', 'en' => 'New feedback'][$locale],
            'body' => $this->memberName.' · '.$this->subject,
        ];
    }
}
