<?php

namespace App\Notifications;

class FeedbackReplied extends ClubNotification
{
    public function __construct(public string $subject, public bool $resolved) {}

    public function kind(): string
    {
        return 'feedback.replied';
    }

    public function page(): string
    {
        return 'complaints';
    }

    protected function text(string $locale): array
    {
        $status = $this->resolved
            ? ['fr' => 'Résolue', 'ar' => 'تمت المعالجة', 'en' => 'Resolved'][$locale]
            : ['fr' => 'Réponse reçue', 'ar' => 'تم الرد', 'en' => 'Reply received'][$locale];

        return [
            'title' => ['fr' => 'Réponse à ta réclamation', 'ar' => 'تم الرد على ملاحظتك', 'en' => 'Reply to your feedback'][$locale],
            'body' => $status.' · '.$this->subject,
        ];
    }
}
