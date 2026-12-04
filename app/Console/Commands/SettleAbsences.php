<?php

namespace App\Console\Commands;

use App\Models\Absence;
use App\Models\Meeting;
use App\Notifications\AbsenceReviewed;
use App\Notifications\ClubNotifier;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('club:settle-absences')]
#[Description('Record as unjustified the absences the staff did not review within a week of the meeting closing')]
class SettleAbsences extends Command
{
    public const GRACE_DAYS = 7;

    public function handle(): int
    {
        $closedDays = Meeting::where('closed_at', '<=', now()->subDays(self::GRACE_DAYS))->select('day');
        $settled = 0;
        foreach (Absence::where('status', Absence::PENDING)->whereIn('day', $closedDays)->with('user')->get() as $absence) {
            $absence->update(['status' => Absence::UNEXCUSED, 'reviewed_at' => now()]);
            ClubNotifier::send($absence->user, new AbsenceReviewed($absence));
            Absence::warnIfNeeded($absence->user);
            $settled++;
        }
        $this->info("Absences settled: {$settled}.");

        return self::SUCCESS;
    }
}
