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

    public function test_a_check_in_without_an_open_meeting_is_accepted_once_a_day_and_is_never_late(): void
    {
        $admin = $this->account('admin');
        $member = $this->account('member');

        $this->actingAs($admin);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', false);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', true);
        $this->assertDatabaseCount('attendances', 1);

        $row = $this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->json('rows.0');
        $this->assertSame(0, $row['late_minutes']);
    }
}
