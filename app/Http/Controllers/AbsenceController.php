<?php

namespace App\Http\Controllers;

use App\Models\Absence;
use App\Models\Meeting;
use App\Models\User;
use App\Notifications\AbsenceJustified;
use App\Notifications\AbsenceReviewed;
use App\Notifications\AbsenceWarning;
use App\Notifications\ClubNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AbsenceController extends Controller
{
    /**
     * Opens the meeting for a day (today by default). Opening an existing day returns it unchanged.
     */
    public function open(Request $request): JsonResponse
    {
        $data = $request->validate(['day' => 'nullable|date_format:Y-m-d|before_or_equal:today']);
        $meeting = Meeting::firstOrCreate(['day' => $data['day'] ?? now()->toDateString()], ['opened_by' => $request->user()->id]);

        return response()->json($meeting, $meeting->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * Closes the meeting, records the absences and warns members who reach the threshold.
     */
    public function close(Request $request, Meeting $meeting): Meeting
    {
        $absent = $meeting->close($request->user());
        $absent->each(fn (User $member) => $this->warnIfNeeded($member));

        return $meeting->fresh();
    }

    /**
     * Reopens a meeting closed by mistake. Absences nobody has touched yet are removed;
     * absences with a reason or a review are kept.
     */
    public function reopen(Meeting $meeting): Meeting
    {
        DB::transaction(function () use ($meeting): void {
            Absence::where('day', $meeting->day)->where('status', Absence::UNEXCUSED)->whereNull('reason')->whereNull('reviewed_by')->delete();
            $meeting->update(['closed_at' => null, 'closed_by' => null]);
        });

        return $meeting->fresh();
    }

    /**
     * Staff decision on an absence: justified with a reason, or unjustified, with an optional note.
     */
    public function review(Request $request, Absence $absence): Absence
    {
        $data = $request->validate([
            'status' => ['required', Rule::in([Absence::EXCUSED, Absence::UNEXCUSED])],
            'reason' => ['nullable', 'required_if:status,'.Absence::EXCUSED, Rule::in(Absence::REASONS)],
            'reason_text' => 'nullable|required_if:reason,other|string|max:300',
            'staff_note' => 'nullable|string|max:1000',
        ]);
        $wasUnexcused = $absence->status === Absence::UNEXCUSED;
        $absence->update([
            'status' => $data['status'],
            'reason' => $data['reason'] ?? $absence->reason,
            'reason_text' => ($data['reason'] ?? $absence->reason) === 'other' ? ($data['reason_text'] ?? $absence->reason_text) : null,
            'staff_note' => $data['staff_note'] ?? null,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);
        ClubNotifier::send($absence->user, new AbsenceReviewed($absence));
        if (! $wasUnexcused && $absence->status === Absence::UNEXCUSED) {
            $this->warnIfNeeded($absence->user);
        }

        return $absence->load('user:id,name,email,photo', 'reviewer:id,name');
    }

    /**
     * The member's absences, attendance rate and meetings, for the profile page.
     *
     * @return array{absences: Collection<int, Absence>, meetings: int, attended: int, unexcused: int}
     */
    public function mine(Request $request): array
    {
        $member = $request->user();
        $summary = Absence::summaryFor($member);

        return [
            'absences' => Absence::where('user_id', $member->id)
                ->where(fn ($query) => $query->whereIn('day', $summary['meeting_days'])->orWhere('day', '>=', now()->toDateString()))
                ->with('reviewer:id,name')->orderByDesc('day')->get(),
            'meetings' => $summary['meetings'],
            'attended' => $summary['attended'],
            'unexcused' => $summary['unexcused'],
        ];
    }

    /**
     * A member justifies a past absence, or announces one for today or a later day.
     */
    public function justify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'day' => 'required|date_format:Y-m-d',
            'reason' => ['required', Rule::in(Absence::REASONS)],
            'reason_text' => 'nullable|required_if:reason,other|string|max:300',
            'note' => 'nullable|string|max:1000',
        ]);
        $member = $request->user();
        $absence = Absence::where('user_id', $member->id)->where('day', $data['day'])->first();
        abort_if($absence?->status === Absence::EXCUSED, 422, 'This absence is already justified.');
        abort_if(! $absence && $data['day'] < now()->toDateString(), 422, 'There is no absence to justify on this day.');
        abort_if(DB::table('attendances')->where('user_id', $member->id)->where('day', $data['day'])->exists(), 422, 'You were present on this day.');
        $values = ['status' => Absence::PENDING, 'reason' => $data['reason'], 'reason_text' => $data['reason'] === 'other' ? $data['reason_text'] : null, 'member_note' => $data['note'] ?? null];
        $absence = $absence ? tap($absence)->update($values) : Absence::create([...$values, 'user_id' => $member->id, 'day' => $data['day']]);
        ClubNotifier::send(ClubNotifier::staff(), new AbsenceJustified($absence, $member->name));

        return response()->json($absence, $absence->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * A member withdraws an announced absence before the meeting is closed.
     *
     * @return array{ok: bool}
     */
    public function withdraw(Request $request, Absence $absence): array
    {
        abort_unless($absence->user_id === $request->user()->id, 404);
        abort_unless($absence->status === Absence::PENDING && ! Meeting::where('day', $absence->day)->whereNotNull('closed_at')->exists(), 422, 'This absence can no longer be withdrawn.');
        $absence->delete();

        return ['ok' => true];
    }

    private function warnIfNeeded(User $member): void
    {
        $count = Absence::unexcusedCount($member);
        if ($count < Absence::WARNING_THRESHOLD) {
            return;
        }
        ClubNotifier::send($member, new AbsenceWarning($member->name, $count, true));
        ClubNotifier::send(ClubNotifier::staff(), new AbsenceWarning($member->name, $count, false));
    }
}
