<?php

namespace App\Notifications;

/**
 * Confirms to the member that their password was just changed, so an unexpected change is noticed.
 */
class PasswordChanged extends ClubNotification
{
    public function kind(): string
    {
        return 'password.changed';
    }

    public function page(): string
    {
        return 'profile';
    }

    protected function text(string $locale): array
    {
        return [
            'title' => ['fr' => 'Mot de passe modifié', 'ar' => 'تم تغيير كلمة المرور', 'en' => 'Password changed'][$locale],
            'body' => [
                'fr' => 'Ton mot de passe vient d’être changé. Ce n’était pas toi ? Préviens le club tout de suite.',
                'ar' => 'تم تغيير كلمة المرور الخاصة بك للتو. إن لم تكن أنت، أخبر النادي فوراً.',
                'en' => 'Your password was just changed. Not you? Tell the club right away.',
            ][$locale],
        ];
    }
}
