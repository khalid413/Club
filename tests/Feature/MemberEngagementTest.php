<?php

namespace Tests\Feature;

use App\Models\ClubEvent;
use App\Models\Meeting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class MemberEngagementTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role = 'member', array $attributes = []): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid(), ...$attributes]);
    }

    private function presence(User $member, User $staff): void
    {
        DB::table('attendances')->insert(['user_id' => $member->id, 'recorded_by' => $staff->id, 'day' => now()->toDateString(), 'checked_in_at' => now()]);
    }

    private function norm(User $admin, int $points = 4): int
    {
        return $this->actingAs($admin)->postJson('/api/admin/norms', ['title' => 'Helping others', 'points' => $points, 'active' => true])->assertOk()->json('id');
    }

    public function test_staff_awards_multiple_stars_in_one_day_and_old_values_survive_norm_changes(): void
    {
        $this->freezeTime();
        $admin = $this->account('admin');
        $staff = $this->account('staff');
        $member = $this->account();
        $this->presence($member, $staff);
        $norm = $this->norm($admin);
        $second = $this->norm($admin, 2);
        $payload = ['day' => now()->toDateString(), 'norm_ids' => [$norm, $second]];
        $this->actingAs($staff)->postJson('/api/admin/users/'.$member->id.'/awards', $payload)->assertCreated()->assertJsonPath('points', 6);
        $this->postJson('/api/admin/users/'.$member->id.'/awards', $payload)->assertCreated();
        $this->actingAs($admin)->patchJson('/api/admin/norms/'.$norm, ['title' => 'Changed', 'points' => 10, 'active' => false])->assertOk();

        $history = $this->actingAs($member)->getJson('/api/members/'.$member->id.'/history')->assertOk()->assertJsonCount(2, 'awards')->assertJsonPath('awards.0.points', 6)->assertJsonPath('awards.0.author', $staff->name);
        $this->assertSame('Helping others', $history->json('awards.0.items.0.title'));
        $this->assertDatabaseHas('award_items', ['norm_id' => $norm, 'points' => 4]);
        $users = $this->actingAs($staff)->getJson('/api/admin/users')->assertOk()->json();
        $this->assertSame(12, (int) collect($users)->firstWhere('id', $member->id)['score']);
        $this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->assertJsonPath('rows.0.day_stars', 2)->assertJsonPath('rows.0.day_points', 12);
    }

    public function test_awards_reject_absence_duplicate_norms_inactive_norms_and_future_days_with_422(): void
    {
        $this->freezeTime();
        $admin = $this->account('admin');
        $member = $this->account();
        $norm = $this->norm($admin);
        $url = '/api/admin/users/'.$member->id.'/awards';
        $this->postJson($url, ['day' => now()->toDateString(), 'norm_ids' => [$norm]])->assertUnprocessable()->assertJsonPath('message', 'The member must be present on this day.');
        $this->presence($member, $admin);
        $this->postJson($url, ['day' => now()->toDateString(), 'norm_ids' => [$norm, $norm]])->assertUnprocessable();
        $this->postJson($url, ['day' => now()->addDay()->toDateString(), 'norm_ids' => [$norm]])->assertUnprocessable();
        $this->patchJson('/api/admin/norms/'.$norm, ['title' => 'Inactive', 'points' => 3, 'active' => false])->assertOk();
        $this->postJson($url, ['day' => now()->toDateString(), 'norm_ids' => [$norm]])->assertUnprocessable()->assertJsonPath('message', 'Select active norms only.');
        $this->assertDatabaseCount('awards', 0);
    }

    public function test_third_remark_bans_scan_and_admin_reactivation_archives_and_resets_counter(): void
    {
        $this->freezeTime();
        $admin = $this->account('admin');
        $staff = $this->account('staff');
        $member = $this->account();
        $this->presence($member, $staff);
        $this->actingAs($staff);
        for ($count = 1; $count <= 3; $count++) {
            $this->postJson('/api/admin/users/'.$member->id.'/remarks', ['day' => now()->toDateString(), 'body' => 'Incident '.$count])->assertCreated()->assertJsonPath('remark_count', $count)->assertJsonPath('banned', $count === 3);
        }
        $this->assertNotNull($member->fresh()->banned_at);
        $this->postJson('/api/admin/users/'.$member->id.'/remarks', ['day' => now()->toDateString(), 'body' => 'Fourth'])->assertUnprocessable();
        $this->postJson('/api/admin/users/'.$member->id.'/reactivate')->assertForbidden();
        $this->travel(1)->days();
        Meeting::factory()->create(['opened_by' => $admin->id]);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertUnprocessable()->assertJsonPath('message', 'Check-in rejected: this member is banned after three remarks.');
        $this->assertDatabaseCount('attendances', 1);
        $this->actingAs($admin)->patchJson('/api/admin/users/'.$member->id, ['status' => 'active'])->assertUnprocessable();
        $this->postJson('/api/admin/users/'.$member->id.'/reactivate')->assertOk();
        $this->assertNull($member->fresh()->banned_at);
        $this->assertSame(0, DB::table('remarks')->where('user_id', $member->id)->whereNull('archived_at')->count());
        $this->assertDatabaseHas('remarks', ['user_id' => $member->id, 'archived_by' => $admin->id]);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', false);
        $this->postJson('/api/admin/users/'.$member->id.'/remarks', ['day' => now()->toDateString(), 'body' => 'New cycle'])->assertCreated()->assertJsonPath('remark_count', 1)->assertJsonPath('banned', false);
        $this->getJson('/api/members/'.$member->id.'/history')->assertOk()->assertJsonCount(4, 'remarks');
    }

    public function test_banned_member_can_login_read_own_history_and_send_feedback(): void
    {
        $member = $this->account('member', ['password' => 'MemberPassword123', 'banned_at' => now()]);
        $this->postJson('/api/login', ['login' => $member->email, 'password' => 'MemberPassword123'])->assertOk();
        $this->getJson('/api/members/'.$member->id.'/history')->assertOk();
        $id = $this->postJson('/api/complaints', ['subject' => 'Please review my ban', 'body' => 'I would like to discuss it.'])->assertCreated()->json('id');
        $this->assertDatabaseHas('complaints', ['id' => $id, 'user_id' => $member->id, 'status' => 'open']);
    }

    public function test_only_admin_changes_roles_and_last_admin_cannot_be_demoted(): void
    {
        $admin = $this->account('admin');
        $member = $this->account();
        $staff = $this->account('staff');
        $this->actingAs($staff)->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'admin'])->assertForbidden();
        $this->actingAs($member)->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'admin'])->assertForbidden();
        $this->actingAs($admin)->patchJson('/api/admin/users/'.$admin->id.'/role', ['role' => 'member'])->assertUnprocessable()->assertJsonPath('message', 'The club must keep at least one administrator.');
        $this->patchJson('/api/admin/users/'.$member->id.'/role', ['role' => 'admin'])->assertOk()->assertJsonPath('role', 'admin');
        $this->patchJson('/api/admin/users/'.$admin->id.'/role', ['role' => 'staff'])->assertOk();
        $this->assertDatabaseHas('users', ['id' => $admin->id, 'role' => 'staff']);
        $this->assertDatabaseHas('users', ['id' => $member->id, 'role' => 'admin']);
    }

    public function test_inactive_banned_and_invalid_roles_are_rejected_with_422(): void
    {
        $admin = $this->account('admin');
        $pending = $this->account('member', ['status' => 'pending']);
        $banned = $this->account('member', ['banned_at' => now()]);
        $this->actingAs($admin)->patchJson('/api/admin/users/'.$pending->id.'/role', ['role' => 'admin'])->assertUnprocessable();
        $this->patchJson('/api/admin/users/'.$banned->id.'/role', ['role' => 'admin'])->assertUnprocessable();
        $this->patchJson('/api/admin/users/'.$admin->id.'/role', ['role' => 'owner'])->assertUnprocessable();
        $this->assertDatabaseHas('users', ['id' => $pending->id, 'role' => 'member']);
    }

    public function test_permissions_restrict_staff_and_members_to_their_workflows(): void
    {
        $admin = $this->account('admin');
        $staff = $this->account('staff');
        $member = $this->account();
        $this->getJson('/api/admin/norms')->assertUnauthorized();
        $this->actingAs($staff)->getJson('/api/admin/norms')->assertOk();
        $this->postJson('/api/admin/norms', ['title' => 'Test', 'points' => 1, 'active' => true])->assertForbidden();
        $this->postJson('/api/admin/scan', ['mode' => 'activation', 'code' => $member->qr_token])->assertForbidden();
        Meeting::factory()->create(['opened_by' => $staff->id]);
        $this->postJson('/api/admin/scan', ['mode' => 'attendance', 'code' => $member->qr_token])->assertOk();
        $this->actingAs($member)->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/members/'.$staff->id.'/history')->assertForbidden();
        $this->postJson('/api/admin/users/'.$member->id.'/remarks', ['day' => now()->toDateString(), 'body' => 'Test'])->assertForbidden();
        $this->postJson('/api/admin/users/'.$member->id.'/awards', ['day' => now()->toDateString(), 'norm_ids' => [1]])->assertForbidden();
    }

    public function test_feedback_is_private_and_staff_can_reply_and_resolve(): void
    {
        $member = $this->account();
        $other = $this->account();
        $staff = $this->account('staff');
        $admin = $this->account('admin');
        $id = $this->actingAs($member)->postJson('/api/complaints', ['subject' => 'Club feedback', 'body' => 'More workshops please', 'user_id' => $other->id, 'status' => 'resolved'])->assertCreated()->json('id');
        $this->assertDatabaseHas('complaints', ['id' => $id, 'user_id' => $member->id, 'status' => 'open']);
        $this->actingAs($other)->getJson('/api/complaints')->assertOk()->assertJsonCount(0);
        $this->patchJson('/api/admin/complaints/'.$id, ['reply' => 'No', 'status' => 'resolved'])->assertForbidden();
        $this->actingAs($staff)->getJson('/api/complaints')->assertOk()->assertJsonCount(1);
        $this->patchJson('/api/admin/complaints/'.$id, ['reply' => 'We will add workshops.', 'status' => 'resolved'])->assertOk();
        $this->actingAs($admin)->getJson('/api/complaints')->assertOk()->assertJsonCount(1);
        $this->actingAs($member)->getJson('/api/complaints')->assertOk()->assertJsonPath('0.reply', 'We will add workshops.')->assertJsonPath('0.status', 'resolved');
        $this->assertDatabaseHas('complaints', ['id' => $id, 'replied_by' => $staff->id]);
    }

    public function test_norm_points_and_empty_incidents_are_validated(): void
    {
        $admin = $this->account('admin');
        $member = $this->account();
        $this->actingAs($admin);
        foreach ([0, 11, 1.5] as $points) {
            $this->postJson('/api/admin/norms', ['title' => 'Test', 'points' => $points, 'active' => true])->assertUnprocessable()->assertJsonValidationErrors('points');
        }
        $this->postJson('/api/admin/norms', ['title' => '', 'points' => 1, 'active' => true])->assertUnprocessable()->assertJsonValidationErrors('title');
        $this->postJson('/api/admin/users/'.$member->id.'/remarks', ['day' => now()->toDateString(), 'body' => '   '])->assertUnprocessable()->assertJsonValidationErrors('body');
        $this->assertDatabaseCount('norms', 0);
        $this->assertDatabaseCount('remarks', 0);
    }

    public function test_private_event_feedback_is_rejected_for_uninvited_member(): void
    {
        $member = $this->account();
        $invited = $this->account();
        $event = ClubEvent::create(['title' => 'Private', 'description' => 'Invite only', 'starts_at' => now()->addDay()]);
        $event->recipients()->attach($invited);
        $payload = ['subject' => 'Event feedback', 'body' => 'Thank you', 'event_id' => $event->id];
        $this->actingAs($member)->postJson('/api/complaints', $payload)->assertForbidden();
        $this->assertDatabaseCount('complaints', 0);
        $this->actingAs($invited)->postJson('/api/complaints', $payload)->assertCreated();
    }
}
