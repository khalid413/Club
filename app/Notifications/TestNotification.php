<?php

namespace App\Notifications;

/**
 * Sent on request from the bell panel, so a member can check that notifications reach this device.
 */
class TestNotification extends ClubNotification
{
    public function kind(): string
    {
        return 'push.test';
    }

    public function page(): string
    {
        return 'profile';
    }

    protected function text(string $locale): array
    {
        return [
            'title' => ['fr' => 'Notification de test', 'ar' => 'إشعار تجريبي', 'en' => 'Test notification'][$locale],
            'body' => [
                'fr' => 'Tout fonctionne : les notifications du club arrivent sur cet appareil.',
                'ar' => 'كل شيء يعمل: إشعارات النادي تصل إلى هذا الجهاز.',
                'en' => 'All good: club notifications reach this device.',
            ][$locale],
        ];
    }
}
