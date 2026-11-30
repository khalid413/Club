<?php

namespace App\Notifications;

/**
 * Warns a member and the staff once the member has reached the unjustified absence threshold.
 */
class AbsenceWarning extends ClubNotification
{
    public function __construct(public string $memberName, public int $count, public bool $forMember) {}

    public function kind(): string
    {
        return 'absence.warning';
    }

    public function page(): string
    {
        return $this->forMember ? 'profile' : 'members';
    }

    protected function text(string $locale): array
    {
        $count = $this->count;
        if ($this->forMember) {
            return [
                'title' => ['fr' => 'Attention aux absences', 'ar' => 'تنبيه بخصوص الغياب', 'en' => 'Absence warning'][$locale],
                'body' => [
                    'fr' => "Tu as {$count} absences non justifiées. Justifie-les depuis ton espace.",
                    'ar' => "لديك {$count} غيابات غير مبررة. يمكنك تبريرها من فضائك.",
                    'en' => "You have {$count} unjustified absences. You can justify them from your space.",
                ][$locale],
            ];
        }

        return [
            'title' => ['fr' => 'Absences répétées', 'ar' => 'غيابات متكررة', 'en' => 'Repeated absences'][$locale],
            'body' => [
                'fr' => "{$this->memberName} · {$count} absences non justifiées",
                'ar' => "{$this->memberName} · {$count} غيابات غير مبررة",
                'en' => "{$this->memberName} · {$count} unjustified absences",
            ][$locale],
        ];
    }
}
