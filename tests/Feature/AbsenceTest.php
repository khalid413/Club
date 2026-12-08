<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\Meeting;
use App\Models\User;
use App\Notifications\AbsenceJustified;
use App\Notifications\AbsenceReviewed;
use App\Notifications\AbsenceWarning;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Tests\TestCase;

class AbsenceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutDefer();
        $this->travelTo(now(config('app.timezone'))->setTime(15, 0));
    }

    private function account(string $role = 'member', array $attributes = []): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid(), 'created_at' => now()->subMonth(), ...$attributes]);
    }

    private function checkIn(User $member, User $staff, ?string $day = null): void
    {
        DB::table('attendances')->insert(['user_id' => $member->id, 'recorded_by' => $staff->id, 'day' => $day ?? now()->toDateString(), 'checked_in_at' => now()]);
    }

    public function test_closing_a_meeting_marks_only_expected_members_who_did_not_check_in_as_absent(): void
    {
        $staff = $this->account('staff');
        $present = $this->account();
        $absent = $this->account();
        $announced = $this->account();
        $this->account('member', ['status' => 'pending']);
        $this->account('member', ['banned_at' => now()]);
        $this->account('member', ['created_at' => now()->addDay()]);
        $this->checkIn($present, $staff);
        Absence::factory()->pending('studies')->create(['user_id' => $announced->id]);

        $meeting = $this->actingAs($staff)->postJson('/api/admin/meetings')->assertCreated()->json();
        $this->postJson('/api/admin/meetings')->assertOk()->assertJsonPath('id', $meeting['id']);
        $this->postJson('/api/admin/meetings/'.$meeting['id'].'/close')->assertOk()->assertJsonPath('closed_by', $staff->id);

        $this->assertSame([$absent->id, $announced->id], Absence::orderBy('user_id')->pluck('user_id')->all());
        $this->assertDatabaseHas('absences', ['user_id' => $absent->id, 'status' => Absence::UNEXCUSED]);
        $this->assertDatabaseHas('absences', ['user_id' => $announced->id, 'status' => Absence::PENDING, 'reason' => 'studies']);
        $this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))
            ->assertJsonPath('meeting.closer.name', $staff->name)
            ->assertJsonPath('meetings.'.now()->toDateString(), true)
            ->assertJsonCount(2, 'absences')
            ->assertJsonCount(1, 'pending_absences');
    }

    public function test_a_check_in_after_the_meeting_closed_is_refused_and_keeps_the_absence(): void
    {
        $staff = $this->account('staff');
        $member = $this->account();
        $meeting = Meeting::factory()->create(['opened_by' => $staff->id]);
        $meeting->close($staff);
        $this->assertDatabaseHas('absences', ['user_id' => $member->id]);

        $this->actingAs($staff)->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertUnprocessable();
        $this->assertDatabaseHas('absences', ['user_id' => $member->id]);
    }

    public function test_a_check_in_while_the_meeting_is_open_removes_an_announced_absence(): void
    {
        $staff = $this->account('staff');
        $member = $this->account();
        Meeting::factory()->create(['opened_by' => $staff->id]);
        Absence::create(['user_id' => $member->id, 'day' => now()->toDateString()]);

        $this->actingAs($staff)->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->assertDatabaseMissing('absences', ['user_id' => $member->id, 'day' => now()->toDateString()]);
    }

    public function test_reopening_keeps_reviewed_absences_and_removes_untouched_ones(): void
    {
        $staff = $this->account('staff');
        $untouched = $this->account();
        $justified = $this->account();
        $meeting = Meeting::factory()->create(['opened_by' => $staff->id]);
        $meeting->close($staff);
        Absence::where('user_id', $justified->id)->update(['status' => Absence::EXCUSED, 'reason' => 'illness', 'reviewed_by' => $staff->id]);

        $this->actingAs($staff)->postJson('/api/admin/meetings/'.$meeting->id.'/reopen')->assertOk()->assertJsonPath('closed_at', null);

        $this->assertDatabaseMissing('absences', ['user_id' => $untouched->id]);
        $this->assertDatabaseHas('absences', ['user_id' => $justified->id, 'status' => Absence::EXCUSED]);
    }

    public function test_members_justify_absences_and_staff_accept_them_with_a_note(): void
    {
        Notification::fake();
        $staff = $this->account('staff');
        $admin = $this->account('admin');
        $member = $this->account();
        Meeting::factory()->closed()->create(['opened_by' => $staff->id]);
        $absence = Absence::factory()->create(['user_id' => $member->id]);

        $this->actingAs($member)->postJson('/api/absences', ['day' => now()->toDateString(), 'reason' => 'other'])->assertJsonValidationErrors('reason_text');
        $this->postJson('/api/absences', ['day' => now()->toDateString(), 'reason' => 'other', 'reason_text' => 'Match de foot régional', 'note' => 'Avec l’équipe du lycée'])->assertOk();
        $this->assertDatabaseHas('absences', ['id' => $absence->id, 'status' => Absence::PENDING, 'reason_text' => 'Match de foot régional', 'member_note' => 'Avec l’équipe du lycée']);
        Notification::assertSentTo([$staff, $admin], AbsenceJustified::class, fn (AbsenceJustified $notification): bool => str_ends_with($notification->toArray($staff)['texts']['ar']['body'], 'Match de foot régional'));

        $this->actingAs($staff)->patchJson('/api/admin/absences/'.$absence->id, ['status' => Absence::EXCUSED, 'reason' => 'other', 'reason_text' => 'Match de foot régional', 'staff_note' => 'Certificat vu'])
            ->assertOk()->assertJsonPath('reviewer.name', $staff->name);
        $this->assertDatabaseHas('absences', ['id' => $absence->id, 'status' => Absence::EXCUSED, 'staff_note' => 'Certificat vu', 'reviewed_by' => $staff->id]);
        Notification::assertSentTo($member, AbsenceReviewed::class, fn (AbsenceReviewed $notification): bool => $notification->toArray($member)['texts']['fr']['title'] === 'Absence justifiée');

        $this->actingAs($member)->postJson('/api/absences', ['day' => now()->toDateString(), 'reason' => 'illness'])->assertUnprocessable();
        $this->getJson('/api/absences')->assertOk()->assertJsonPath('meetings', 1)->assertJsonPath('attended', 0)->assertJsonPath('unexcused', 0)->assertJsonPath('absences.0.reviewer.name', $staff->name);
    }

    public function test_a_refused_absence_cannot_be_sent_again(): void
    {
        $staff = $this->account('staff');
        $member = $this->account();
        Meeting::factory()->closed()->create(['opened_by' => $staff->id]);
        $absence = Absence::factory()->create(['user_id' => $member->id]);
        $this->actingAs($staff)->patchJson('/api/admin/absences/'.$absence->id, ['status' => Absence::UNEXCUSED, 'staff_note' => 'No proof'])->assertOk();

        $this->actingAs($member)->postJson('/api/absences', ['day' => now()->toDateString(), 'reason' => 'illness'])->assertUnprocessable();
        $this->assertDatabaseHas('absences', ['id' => $absence->id, 'status' => Absence::UNEXCUSED]);
    }

    public function test_absences_left_unreviewed_for_a_week_after_closing_become_unjustified(): void
    {
        Notification::fake();
        $staff = $this->account('staff');
        $member = $this->account();
        $old = Meeting::factory()->closed()->create(['day' => now()->subDays(10)->toDateString(), 'closed_at' => now()->subDays(8), 'opened_by' => $staff->id]);
        $recent = Meeting::factory()->closed()->create(['day' => now()->subDays(2)->toDateString(), 'closed_at' => now()->subDay(), 'opened_by' => $staff->id]);
        $waiting = Absence::factory()->create(['user_id' => $member->id, 'day' => $old->day, 'status' => Absence::PENDING, 'reason' => 'family']);
        $fresh = Absence::factory()->create(['user_id' => $member->id, 'day' => $recent->day, 'status' => Absence::PENDING, 'reason' => 'family']);

        $this->artisan('club:settle-absences')->assertSuccessful();

        $this->assertDatabaseHas('absences', ['id' => $waiting->id, 'status' => Absence::UNEXCUSED]);
        $this->assertDatabaseHas('absences', ['id' => $fresh->id, 'status' => Absence::PENDING]);
        Notification::assertSentTo($member, AbsenceReviewed::class);
    }

    public function test_members_announce_and_withdraw_future_absences_but_cannot_invent_past_ones(): void
    {
        Notification::fake();
        $member = $this->account();
        $other = $this->account();
        $this->actingAs($member)->postJson('/api/absences', ['day' => now()->subDays(3)->toDateString(), 'reason' => 'travel'])->assertUnprocessable()->assertJsonPath('message', 'There is no absence to justify on this day.');

        $id = $this->postJson('/api/absences', ['day' => now()->addDays(4)->toDateString(), 'reason' => 'family'])->assertCreated()->json('id');
        $this->actingAs($other)->deleteJson('/api/absences/'.$id)->assertNotFound();
        $this->actingAs($member)->deleteJson('/api/absences/'.$id)->assertOk();
        $this->assertDatabaseCount('absences', 0);
    }

    public function test_reaching_three_unjustified_absences_warns_the_member_and_the_staff(): void
    {
        Notification::fake();
        $staff = $this->account('staff');
        $member = $this->account();
        foreach ([3, 2, 1] as $daysAgo) {
            Meeting::factory()->create(['day' => now()->subDays($daysAgo * 7)->toDateString(), 'opened_by' => $staff->id])->close($staff);
        }
        Notification::assertNothingSentTo($member);

        $today = Meeting::factory()->create(['opened_by' => $staff->id]);
        $this->actingAs($staff)->postJson('/api/admin/meetings/'.$today->id.'/close')->assertOk();

        Notification::assertSentTo($member, AbsenceWarning::class, fn (AbsenceWarning $notification): bool => $notification->forMember && $notification->count === 4);
        Notification::assertSentTo($staff, AbsenceWarning::class, fn (AbsenceWarning $notification): bool => ! $notification->forMember && $notification->toArray($staff)['texts']['fr']['body'] === $member->name.' · 4 absences non justifiées');
    }

    public function test_refusing_a_justification_counts_toward_the_warning(): void
    {
        Notification::fake();
        $staff = $this->account('staff');
        $member = $this->account();
        foreach ([2, 1] as $weeksAgo) {
            $day = now()->subWeeks($weeksAgo)->toDateString();
            Meeting::factory()->closed()->create(['day' => $day, 'opened_by' => $staff->id]);
            Absence::factory()->create(['user_id' => $member->id, 'day' => $day]);
        }
        Meeting::factory()->closed()->create(['opened_by' => $staff->id]);
        $pending = Absence::factory()->pending()->create(['user_id' => $member->id]);

        $this->actingAs($staff)->patchJson('/api/admin/absences/'.$pending->id, ['status' => Absence::UNEXCUSED, 'staff_note' => 'Pas de justificatif'])->assertOk();

        Notification::assertSentTo($member, AbsenceReviewed::class);
        Notification::assertSentTo($member, AbsenceWarning::class, fn (AbsenceWarning $notification): bool => $notification->count === 3);
    }

    public function test_member_history_includes_attendance_since_joining(): void
    {
        $staff = $this->account('staff');
        $member = $this->account('member', ['created_at' => now()->subWeeks(2)]);
        foreach ([3, 2, 1, 0] as $weeksAgo) {
            Meeting::factory()->closed()->create(['day' => now()->subWeeks($weeksAgo)->toDateString(), 'opened_by' => $staff->id]);
        }
        $this->checkIn($member, $staff, now()->subWeeks(2)->toDateString());
        $this->checkIn($member, $staff);
        Absence::factory()->create(['user_id' => $member->id, 'day' => now()->subWeek()->toDateString()]);

        $this->actingAs($staff)->getJson('/api/members/'.$member->id.'/history')->assertOk()
            ->assertJsonPath('attendance', ['meetings' => 3, 'attended' => 2, 'unexcused' => 1, 'excused' => 0]);
    }

    public function test_only_staff_run_meetings_and_review_absences(): void
    {
        $member = $this->account();
        $absence = Absence::factory()->create(['user_id' => $member->id]);

        $this->postJson('/api/admin/meetings')->assertUnauthorized();
        $this->actingAs($member)->postJson('/api/admin/meetings')->assertForbidden();
        $this->patchJson('/api/admin/absences/'.$absence->id, ['status' => Absence::EXCUSED, 'reason' => 'illness'])->assertForbidden();
        $this->actingAs($this->account('staff'))->postJson('/api/admin/meetings', ['day' => now()->addDay()->toDateString()])->assertJsonValidationErrors('day');
        $this->patchJson('/api/admin/absences/'.$absence->id, ['status' => Absence::EXCUSED])->assertJsonValidationErrors('reason');
        $this->assertDatabaseCount('meetings', 0);
    }
}
