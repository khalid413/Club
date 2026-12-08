<?php

namespace Tests\Feature;

use App\Models\Meeting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CheckOutTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role): User
    {
        $user = User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid()]);
        Meeting::firstOrCreate(['day' => now()->toDateString()], ['opened_by' => $user->id]);

        return $user;
    }

    private function rows(): array
    {
        return $this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->json('rows');
    }

    public function test_staff_records_the_exit_time_of_a_member_who_checked_in_today(): void
    {
        $this->travelTo(now()->setTime(17, 5));
        $staff = $this->account('staff');
        $member = $this->account('member');
        $this->actingAs($staff)->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->assertNull($this->rows()[0]['checked_out_at']);

        $this->travelTo(now()->setTime(18, 25));
        $this->postJson('/api/admin/attendance/'.$member->id.'/checkout')->assertOk()->assertJsonPath('checked_out_at', now()->toDateTimeString());

        $this->assertSame(now()->toDateTimeString(), $this->rows()[0]['checked_out_at']);
    }

    public function test_the_exit_needs_a_check_in_and_cannot_be_recorded_twice(): void
    {
        $staff = $this->account('staff');
        $member = $this->account('member');
        $this->actingAs($staff)->postJson('/api/admin/attendance/'.$member->id.'/checkout')->assertNotFound();

        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->postJson('/api/admin/attendance/'.$member->id.'/checkout')->assertOk();
        $this->postJson('/api/admin/attendance/'.$member->id.'/checkout')->assertUnprocessable();
    }

    public function test_a_mistaken_exit_can_be_undone_and_members_cannot_record_exits(): void
    {
        $staff = $this->account('staff');
        $member = $this->account('member');
        $this->actingAs($staff)->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->postJson('/api/admin/attendance/'.$member->id.'/checkout')->assertOk();

        $this->deleteJson('/api/admin/attendance/'.$member->id.'/checkout')->assertOk();
        $this->assertNull(DB::table('attendances')->where('user_id', $member->id)->value('checked_out_at'));

        $this->actingAs($member)->postJson('/api/admin/attendance/'.$member->id.'/checkout')->assertForbidden();
    }
}
