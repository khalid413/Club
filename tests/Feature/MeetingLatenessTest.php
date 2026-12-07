<?php

namespace Tests\Feature;

use App\Models\Meeting;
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
        $this->postJson('/api/admin/scan', ['code' => $late->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->postJson('/api/admin/scan', ['code' => $staff->qr_token, 'mode' => 'attendance'])->assertOk();

        $rows = collect($this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->json('rows'))->keyBy('id');
        $this->assertSame(0, $rows[$onTime->id]['late_minutes']);
        $this->assertSame(12, $rows[$late->id]['late_minutes']);
        $this->assertSame(0, $rows[$staff->id]['late_minutes']);
    }

    public function test_nobody_can_check_in_before_the_meeting_is_opened(): void
    {
        $admin = $this->account('admin');
        $member = $this->account('member');

        $this->actingAs($admin)->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertUnprocessable();
        $this->assertDatabaseCount('attendances', 0);

        Meeting::factory()->create(['opened_by' => $admin->id]);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk();
    }
}
