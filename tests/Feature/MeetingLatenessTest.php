<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class MeetingLatenessTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid(), 'created_at' => now()->subMonth()]);
    }

    public function test_lateness_counts_from_the_moment_the_admin_opened_the_meeting(): void
    {
        $this->travelTo(now()->setTime(17, 0));
        $admin = $this->account('admin');
        $onTime = $this->account('member');
        $late = $this->account('member');
        $staff = $this->account('staff');
        $this->actingAs($admin)->postJson('/api/admin/meetings')->assertCreated();

        $this->postJson('/api/admin/scan', ['code' => $onTime->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->travelTo(now()->setTime(17, 12, 40));
        $this->postJson('/api/admin/scan', ['code' => $late->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('late_minutes', 12)->assertJsonPath('today', 2);
        $this->postJson('/api/admin/scan', ['code' => $staff->qr_token, 'mode' => 'attendance'])->assertOk();

        $rows = collect($this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->json('rows'))->keyBy('id');
        $this->assertSame(0, $rows[$onTime->id]['late_minutes']);
        $this->assertSame(12, $rows[$late->id]['late_minutes']);
        $this->assertSame(0, $rows[$staff->id]['late_minutes']);
    }

    public function test_a_scan_is_rejected_before_the_meeting_starts_and_after_it_ends(): void
    {
        $admin = $this->account('admin');
        $member = $this->account('member');
        $staff = $this->account('staff');

        $this->actingAs($admin);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertUnprocessable()->assertJsonPath('message', 'The meeting has not started yet.');
        $this->postJson('/api/admin/scan', ['code' => $staff->qr_token, 'mode' => 'attendance'])->assertUnprocessable();
        $this->assertDatabaseCount('attendances', 0);

        $meetingId = $this->postJson('/api/admin/meetings')->assertCreated()->json('id');
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', false);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', true);

        $this->postJson('/api/admin/meetings/'.$meetingId.'/close')->assertOk();
        $this->postJson('/api/admin/scan', ['code' => $staff->qr_token, 'mode' => 'attendance'])->assertUnprocessable()->assertJsonPath('message', 'The meeting is over: check-in is closed.');
        $this->assertDatabaseCount('attendances', 1);
    }
}
