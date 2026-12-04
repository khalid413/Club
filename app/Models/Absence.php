<?php

namespace App\Models;

use App\Notifications\AbsenceWarning;
use App\Notifications\ClubNotifier;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class Absence extends Model
{
    use HasFactory;

    public const UNEXCUSED = 'unexcused';

    public const PENDING = 'pending';

    public const EXCUSED = 'excused';

    public const REASONS = ['illness', 'studies', 'family', 'travel', 'other'];

    /**
     * Unjustified absences that trigger a warning to the member and the staff.
     */
    public const WARNING_THRESHOLD = 3;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * Unjustified absences counted on closed meetings only.
     */
    public static function unexcusedCount(User $member): int
    {
        return self::where('user_id', $member->id)->where('status', self::UNEXCUSED)
            ->whereIn('day', Meeting::whereNotNull('closed_at')->select('day'))
            ->count();
    }

    /**
     * Warns the member and the staff once the member reaches the unjustified absence threshold.
     */
    public static function warnIfNeeded(User $member): void
    {
        $count = self::unexcusedCount($member);
        if ($count < self::WARNING_THRESHOLD) {
            return;
        }
        ClubNotifier::send($member, new AbsenceWarning($member->name, $count, true));
        ClubNotifier::send(ClubNotifier::staff(), new AbsenceWarning($member->name, $count, false));
    }

    /**
     * Attendance figures for a member over the closed meetings since they joined.
     *
     * @return array{meeting_days: Collection<int, string>, meetings: int, attended: int, unexcused: int, excused: int}
     */
    public static function summaryFor(User $member): array
    {
        $meetingDays = Meeting::whereNotNull('closed_at')->whereDate('day', '>=', $member->created_at->toDateString())->pluck('day');
        $absences = self::where('user_id', $member->id)->whereIn('day', $meetingDays)->get(['status']);

        return [
            'meeting_days' => $meetingDays,
            'meetings' => $meetingDays->count(),
            'attended' => DB::table('attendances')->where('user_id', $member->id)->whereIn('day', $meetingDays)->count(),
            'unexcused' => $absences->where('status', self::UNEXCUSED)->count(),
            'excused' => $absences->where('status', self::EXCUSED)->count(),
        ];
    }

    /**
     * The reason in the given language, with the free text for "other".
     */
    public function reasonLabel(string $locale): ?string
    {
        if (! $this->reason) {
            return null;
        }
        $labels = [
            'illness' => ['fr' => 'Maladie', 'ar' => 'مرض', 'en' => 'Illness'],
            'studies' => ['fr' => 'Études / examens', 'ar' => 'دراسة / امتحانات', 'en' => 'Studies / exams'],
            'family' => ['fr' => 'Famille', 'ar' => 'عائلة', 'en' => 'Family'],
            'travel' => ['fr' => 'Voyage', 'ar' => 'سفر', 'en' => 'Travel'],
            'other' => ['fr' => 'Autre', 'ar' => 'سبب آخر', 'en' => 'Other'],
        ];
        $label = $labels[$this->reason][$locale] ?? $this->reason;

        return $this->reason === 'other' && $this->reason_text ? $this->reason_text : $label;
    }
}
