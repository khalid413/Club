<?php

namespace App\Notifications;

use App\Models\Absence;
use Carbon\Carbon;

/**
 * Tells the staff that a member justified an absence, or announced one in advance.
 */
class AbsenceJustified extends ClubNotification
{
    public function __construct(public Absence $absence, public string $memberName) {}

    public function kind(): string
    {
        return 'absence.justified';
    }

    public function page(): string
    {
        return 'attendance';
    }

    protected function text(string $locale): array
    {
        $date = $this->clubDate(Carbon::parse($this->absence->day), $locale, 'dddd D MMMM');

        return [
            'title' => ['fr' => 'Absence à valider', 'ar' => 'غياب في انتظار المصادقة', 'en' => 'Absence to review'][$locale],
            'body' => $this->memberName.' · '.$date.' · '.$this->absence->reasonLabel($locale),
        ];
    }
}
