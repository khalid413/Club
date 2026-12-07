<?php

namespace Tests\Feature;

use App\Models\Meeting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class StaffAttendanceTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid()]);
    }

    public function test_staff_and_admins_are_checked_in_by_scanning_their_pass_and_listed_with_their_role(): void
    {
        $admin = $this->account('admin');
        $staff = $this->account('staff');
        $member = $this->account('member');
        $this->actingAs($admin);
        Meeting::factory()->create(['opened_by' => $admin->id]);

        foreach ([$staff, $admin, $member] as $person) {
            $this->postJson('/api/admin/scan', ['code' => json_encode($person->ticket()), 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', false);
        }
        $this->postJson('/api/admin/scan', ['code' => $staff->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', true);

        $rows = collect($this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->json('rows'));
        $this->assertSame(['admin', 'member', 'staff'], $rows->pluck('role')->sort()->values()->all());
        $this->assertSame(3, $rows->count());
    }

    public function test_a_staff_member_can_scan_another_staff_pass_but_activation_stays_for_members_only(): void
    {
        $staff = $this->account('staff');
        $other = $this->account('staff');
        $this->actingAs($staff);
        Meeting::factory()->create(['opened_by' => $staff->id]);

        $this->postJson('/api/admin/scan', ['code' => $other->qr_token, 'mode' => 'attendance'])->assertOk();

        $this->actingAs($this->account('admin'));
        $this->postJson('/api/admin/scan', ['code' => $other->qr_token, 'mode' => 'activation'])->assertNotFound();
    }

    public function test_every_new_account_receives_a_qr_pass_that_the_session_exposes(): void
    {
        $staff = User::factory()->create(['role' => 'staff', 'status' => 'active']);
        $this->assertNotEmpty($staff->qr_token);

        $this->actingAs($staff)->getJson('/api/me')->assertOk()->assertJsonPath('ticket.token', $staff->qr_token);
    }
}
