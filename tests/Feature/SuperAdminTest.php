<?php

namespace Tests\Feature;

use App\Models\Meeting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class SuperAdminTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role, array $attributes = []): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid(), ...$attributes]);
    }

    public function test_promotion_needs_the_secret_code(): void
    {
        $admin = $this->account('admin');
        $member = $this->account('member');
        $this->actingAs($admin);

        $this->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'super_admin'])->assertForbidden();
        $this->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'super_admin', 'code' => '000000'])->assertForbidden();
        $this->assertSame('member', $member->fresh()->role);

        $this->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'super_admin', 'code' => 'test-only-code'])->assertOk()->assertJsonPath('role', 'super_admin');
    }

    public function test_promotion_is_refused_when_no_code_is_configured_and_for_staff(): void
    {
        $member = $this->account('member');
        config(['club.super_admin_code' => null]);
        $this->actingAs($this->account('admin'))->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'super_admin', 'code' => ''])->assertForbidden();

        config(['club.super_admin_code' => 'test-only-code']);
        $this->actingAs($this->account('staff'))->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'super_admin', 'code' => 'test-only-code'])->assertForbidden();
        $this->assertSame('member', $member->fresh()->role);
    }

    public function test_a_super_admin_has_every_administrator_access(): void
    {
        $super = $this->account('super_admin');
        $this->actingAs($super);

        $this->getJson('/api/admin/site')->assertOk();
        $this->getJson('/api/admin/users')->assertOk()->assertJsonFragment(['id' => $super->id]);
        $this->postJson('/api/admin/meetings')->assertCreated();
        $this->postJson('/api/admin/scan', ['code' => $super->qr_token, 'mode' => 'attendance'])->assertOk();
    }

    public function test_an_admin_cannot_touch_a_super_admin_but_a_super_admin_can_manage_admins(): void
    {
        $super = $this->account('super_admin');
        $admin = $this->account('admin');

        $this->actingAs($admin);
        $this->patchJson('/api/admin/users/'.$super->id.'/role', ['role' => 'member'])->assertForbidden();
        $this->patchJson('/api/admin/users/'.$super->id, ['name' => 'Hacked'])->assertForbidden();
        $this->patchJson('/api/admin/users/'.$other = $this->account('admin')->id, ['status' => 'suspended'])->assertForbidden();

        $this->actingAs($super);
        $this->patchJson('/api/admin/users/'.$other, ['status' => 'suspended'])->assertOk();
        $this->assertSame('suspended', User::findOrFail($other)->status);
    }

    public function test_the_last_super_admin_cannot_be_demoted_but_one_of_two_can(): void
    {
        $first = $this->account('super_admin');
        $this->actingAs($first);
        $this->patchJson('/api/admin/users/'.$first->id.'/role', ['role' => 'admin'])->assertUnprocessable();

        $second = $this->account('super_admin');
        $this->patchJson('/api/admin/users/'.$second->id.'/role', ['role' => 'admin'])->assertOk();
        $this->assertSame('admin', $second->fresh()->role);
    }

    public function test_only_a_super_admin_deletes_accounts_and_the_history_is_kept(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('members/photo.jpg', 'x');
        $super = $this->account('super_admin');
        $staff = $this->account('staff', ['photo' => 'members/photo.jpg']);
        $member = $this->account('member');
        $meeting = Meeting::factory()->create(['opened_by' => $staff->id]);
        DB::table('attendances')->insert(['user_id' => $member->id, 'recorded_by' => $staff->id, 'day' => now()->toDateString(), 'checked_in_at' => now()]);

        $this->actingAs($this->account('admin'))->deleteJson('/api/admin/users/'.$member->id)->assertForbidden();

        $this->actingAs($super);
        $this->deleteJson('/api/admin/users/'.$super->id)->assertUnprocessable();
        $this->deleteJson('/api/admin/users/'.$staff->id)->assertOk();

        $this->assertModelMissing($staff);
        Storage::disk('public')->assertMissing('members/photo.jpg');
        $this->assertSame($super->id, $meeting->fresh()->opened_by);
        $this->assertSame($super->id, (int) DB::table('attendances')->where('user_id', $member->id)->value('recorded_by'));

        $this->deleteJson('/api/admin/users/'.$member->id)->assertOk();
        $this->assertDatabaseCount('attendances', 0);

        $other = $this->account('super_admin');
        $this->deleteJson('/api/admin/users/'.$other->id)->assertUnprocessable();
        $this->assertModelExists($other);
    }
}
