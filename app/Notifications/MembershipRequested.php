<?php

namespace App\Notifications;

use App\Models\User;

class MembershipRequested extends ClubNotification
{
    public function __construct(public User $applicant) {}

    public function kind(): string
    {
        return 'membership.requested';
    }

    public function page(): string
    {
        return 'requests';
    }

    protected function text(string $locale): array
    {
        return [
            'title' => ['fr' => 'Nouvelle demande d’adhésion', 'ar' => 'طلب عضوية جديد', 'en' => 'New membership request'][$locale],
            'body' => $this->applicant->name,
        ];
    }
}
