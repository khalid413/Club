<?php

namespace App\Notifications;

use App\Models\Absence;
use Carbon\Carbon;

/**
 * Tells a member whether the staff accepted the reason given for an absence.
 */
class AbsenceReviewed extends ClubNotification
{
    public function __construct(public Absence $absence) {}

    public function kind(): string
    {
        return 'absence.reviewed';
    }

    public function page(): string
    {
        return 'profile';
    }

    protected function text(string $locale): array
    {
        $accepted = $this->absence->status === Absence::EXCUSED;
        $date = $this->clubDate(Carbon::parse($this->absence->day), $locale, 'dddd D MMMM');
        $note = $this->absence->staff_note ? ' · '.$this->absence->staff_note : '';

        return [
            'title' => $accepted
                ? ['fr' => 'Absence justifiée', 'ar' => 'تم قبول تبرير الغياب', 'en' => 'Absence justified'][$locale]
                : ['fr' => 'Justification refusée', 'ar' => 'تم رفض تبرير الغياب', 'en' => 'Justification refused'][$locale],
            'body' => $date.$note,
        ];
    }
}
