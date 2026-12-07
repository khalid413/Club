<?php

namespace Tests\Feature;

use App\Mail\MembershipApproved;
use App\Models\ClubEvent;
use App\Models\Meeting;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class ClubWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private function member(array $attributes = []): User
    {
        return User::factory()->create(['phone' => '+212'.random_int(600000000, 699999999), 'status' => 'active', 'qr_token' => (string) Str::uuid(), ...$attributes]);
    }

    public function test_registration_activation_login_and_duplicate_attendance(): void
    {
        Storage::fake('public');
        $response = $this->postJson('/api/register', ['name' => 'New Member', 'email' => 'new@example.com', 'phone' => '+212611111111', 'photo' => UploadedFile::fake()->image('member.jpg')])->assertCreated()->assertJsonPath('ticket.name', 'New Member');
        $member = User::where('email', 'new@example.com')->firstOrFail();
        $this->assertEquals('pending', $member->status);
        $this->postJson('/api/login', ['login' => $member->email, 'password' => 'password'])->assertStatus(422);
        $admin = $this->member(['role' => 'admin']);
        $this->actingAs($admin);
        $this->postJson('/api/admin/scan', ['code' => json_encode($response->json('ticket')), 'mode' => 'activation'])->assertOk()->assertJsonPath('user.id', $member->id);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertStatus(422);
        $this->patchJson('/api/admin/users/'.$member->id, ['status' => 'active', 'password' => 'FirstPassword123'])->assertOk();
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertStatus(422)->assertJsonPath('message', 'No meeting is open right now. Ask an administrator to open the meeting before scanning.');
        Meeting::factory()->create(['opened_by' => $admin->id]);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', false);
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk()->assertJsonPath('duplicate', true);
        $this->assertDatabaseCount('attendances', 1);
        $this->getJson('/api/admin/attendance?date='.now()->toDateString().'&month='.now()->format('Y-m'))->assertOk()->assertJsonCount(1, 'rows');
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['login' => $member->phone, 'password' => 'FirstPassword123'])->assertOk()->assertJsonPath('user.id', $member->id);
    }

    public function test_approving_without_a_password_generates_one_and_emails_the_welcome(): void
    {
        Mail::fake();
        $this->withoutDefer();
        Storage::fake('public');
        $ticket = $this->postJson('/api/register', ['name' => 'Kenza Ouali', 'email' => 'kenza@example.com', 'phone' => '+212633333333', 'photo' => UploadedFile::fake()->image('kenza.jpg')])->assertCreated()->json('ticket');
        $member = User::where('email', 'kenza@example.com')->firstOrFail();
        $this->postJson('/api/ticket-status', ['token' => $ticket['token']])->assertOk()->assertJsonPath('status', 'pending');

        $response = $this->actingAs($this->member(['role' => 'admin']))->patchJson('/api/admin/users/'.$member->id, ['status' => 'active'])->assertOk();
        $password = $response->json('temporary_password');
        $this->assertSame(10, strlen($password));
        Mail::assertSent(MembershipApproved::class, fn (MembershipApproved $mail): bool => $mail->hasTo('kenza@example.com') && $mail->temporaryPassword === $password);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/ticket-status', ['token' => $ticket['token']])->assertOk()->assertJsonPath('status', 'active');
        $this->postJson('/api/login', ['login' => 'kenza@example.com', 'password' => $password])->assertOk();
    }

    public function test_the_approved_applicant_receives_the_password_once_and_only_with_the_private_claim(): void
    {
        Mail::fake();
        $this->withoutDefer();
        Storage::fake('public');
        $registered = $this->postJson('/api/register', ['name' => 'Salma Idrissi', 'email' => 'salma@example.com', 'phone' => '+212644444444', 'photo' => UploadedFile::fake()->image('salma.jpg')])->assertCreated();
        $ticket = $registered->json('ticket');
        $claim = $registered->json('claim');
        $this->assertArrayNotHasKey('claim', $ticket);
        $member = User::where('email', 'salma@example.com')->firstOrFail();
        $this->postJson('/api/ticket-status', ['token' => $ticket['token'], 'claim' => $claim])->assertOk()->assertJsonMissingPath('password');

        $password = $this->actingAs($this->member(['role' => 'admin']))->patchJson('/api/admin/users/'.$member->id, ['status' => 'active'])->json('temporary_password');
        $this->assertStringNotContainsString($password, (string) $member->fresh()->welcome_password);
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/ticket-status', ['token' => $ticket['token'], 'claim' => 'wrong'])->assertOk()->assertJsonPath('status', 'active')->assertJsonMissingPath('password');
        $this->assertNull($member->fresh()->welcome_password);

        $second = $this->postJson('/api/register', ['name' => 'Omar Tazi', 'email' => 'omar@example.com', 'phone' => '+212655555555', 'photo' => UploadedFile::fake()->image('omar.jpg')])->assertCreated();
        $omar = User::where('email', 'omar@example.com')->firstOrFail();
        $omarPassword = $this->actingAs($this->member(['role' => 'admin']))->patchJson('/api/admin/users/'.$omar->id, ['status' => 'active'])->json('temporary_password');
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/ticket-status', ['token' => $second->json('ticket.token'), 'claim' => $second->json('claim')])
            ->assertOk()->assertJsonPath('email', 'omar@example.com')->assertJsonPath('password', $omarPassword)
            ->assertHeader('Cache-Control');
        $this->postJson('/api/ticket-status', ['token' => $second->json('ticket.token'), 'claim' => $second->json('claim')])->assertOk()->assertJsonMissingPath('password');
    }

    public function test_the_admin_can_resend_a_login_only_until_the_member_chooses_their_own_password(): void
    {
        Mail::fake();
        $this->withoutDefer();
        $admin = $this->member(['role' => 'admin']);
        $member = $this->member(['status' => 'active', 'password' => 'first-password', 'password_changed_at' => null]);

        $this->actingAs($this->member())->postJson('/api/admin/users/'.$member->id.'/resend-login')->assertForbidden();

        $password = $this->actingAs($admin)->postJson('/api/admin/users/'.$member->id.'/resend-login')->assertOk()->json('temporary_password');
        $this->assertSame(10, strlen($password));
        Mail::assertSent(MembershipApproved::class, fn (MembershipApproved $mail): bool => $mail->hasTo($member->email) && $mail->temporaryPassword === $password);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', ['login' => $member->email, 'password' => 'first-password'])->assertUnprocessable();
        $this->postJson('/api/login', ['login' => $member->email, 'password' => $password])->assertOk();

        $member->update(['password_changed_at' => now()]);
        $this->actingAs($admin)->postJson('/api/admin/users/'.$member->id.'/resend-login')->assertUnprocessable();
        $this->actingAs($admin)->postJson('/api/admin/users/'.$admin->id.'/resend-login')->assertUnprocessable();
    }

    public function test_a_membership_request_can_be_refused_and_the_person_can_apply_again(): void
    {
        Storage::fake('public');
        $this->postJson('/api/register', ['name' => 'Refused Person', 'email' => 'refused@example.com', 'phone' => '+212622222222', 'photo' => UploadedFile::fake()->image('refused.jpg')])->assertCreated();
        $request = User::where('email', 'refused@example.com')->firstOrFail();
        Storage::disk('public')->assertExists($request->photo);
        $admin = $this->member(['role' => 'admin']);
        $active = $this->member();

        $this->actingAs($this->member())->deleteJson('/api/admin/users/'.$request->id.'/request')->assertForbidden();
        $this->actingAs($admin)->deleteJson('/api/admin/users/'.$active->id.'/request')->assertUnprocessable();
        $this->patchJson('/api/admin/users/'.$request->id, ['status' => 'rejected'])->assertUnprocessable();

        $this->deleteJson('/api/admin/users/'.$request->id.'/request')->assertOk();
        $this->assertDatabaseMissing('users', ['email' => 'refused@example.com']);
        Storage::disk('public')->assertMissing($request->photo);

        $this->postJson('/api/register', ['name' => 'Refused Person', 'email' => 'refused@example.com', 'phone' => '+212622222222', 'photo' => UploadedFile::fake()->image('again.jpg')])->assertCreated();
    }

    public function test_member_cannot_manage_club_and_suspended_sessions_are_blocked(): void
    {
        $member = $this->member();
        $this->actingAs($member)->getJson('/api/admin/users')->assertForbidden();
        $this->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertForbidden();
        $member->update(['status' => 'suspended']);
        $this->getJson('/api/me')->assertForbidden();
    }

    public function test_private_event_visibility_capacity_and_cancellation(): void
    {
        $a = $this->member();
        $b = $this->member();
        $c = $this->member();
        $private = ClubEvent::create(['title' => 'Private', 'description' => 'Invitation only', 'starts_at' => now()->addDay(), 'capacity' => 1]);
        $private->recipients()->attach([$a->id, $b->id]);
        ClubEvent::create(['title' => 'General', 'description' => 'Everyone', 'starts_at' => now()->addDays(2)]);
        $this->actingAs($c)->getJson('/api/events')->assertOk()->assertJsonCount(1);
        $this->postJson('/api/events/'.$private->id.'/book')->assertForbidden();
        $this->actingAs($a)->getJson('/api/events')->assertJsonCount(2)->assertJsonMissingPath('0.recipients');
        $this->postJson('/api/events/'.$private->id.'/book')->assertOk()->assertJsonPath('booked', true);
        $this->actingAs($b)->postJson('/api/events/'.$private->id.'/book')->assertStatus(422);
        $this->actingAs($a)->postJson('/api/events/'.$private->id.'/book')->assertOk()->assertJsonPath('booked', false);
        $this->actingAs($b)->postJson('/api/events/'.$private->id.'/book')->assertOk();
    }

    public function test_event_management_and_timezone(): void
    {
        $admin = $this->member(['role' => 'admin']);
        $member = $this->member();
        $this->actingAs($admin);
        $data = ['title' => 'Workshop', 'description' => 'Learn together', 'starts_at' => '2026-12-10T09:00:00.000Z', 'capacity' => 2, 'recipients' => [$member->id]];
        $event = $this->postJson('/api/admin/events', $data)->assertCreated()->json();
        $this->assertDatabaseHas('event_recipients', ['event_id' => $event['id'], 'user_id' => $member->id]);
        $this->assertEquals('2026-12-10T09:00:00.000000Z', ClubEvent::find($event['id'])->starts_at->toISOString());
        $this->postJson('/api/admin/events/'.$event['id'], [...$data, 'title' => 'Updated', 'recipients' => []])->assertOk();
        $this->assertDatabaseCount('event_recipients', 0);
        $this->deleteJson('/api/admin/events/'.$event['id'])->assertOk();
        $this->assertDatabaseCount('events', 0);
    }

    public function test_attendance_day_uses_club_timezone(): void
    {
        $this->travelTo(Carbon::parse('2026-12-01 00:15:00', 'Africa/Casablanca'));
        $admin = $this->member(['role' => 'admin']);
        $member = $this->member();
        Meeting::factory()->create(['day' => '2026-12-01', 'opened_by' => $admin->id]);
        $this->actingAs($admin)->postJson('/api/admin/scan', ['code' => $member->qr_token, 'mode' => 'attendance'])->assertOk();
        $this->assertDatabaseHas('attendances', ['day' => '2026-12-01', 'checked_in_at' => '2026-12-01 00:15:00']);
    }

    public function test_guest_and_invalid_ticket_are_rejected(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
        $this->actingAs($this->member(['role' => 'admin']))->postJson('/api/admin/scan', ['code' => 'not-a-real-ticket', 'mode' => 'attendance'])->assertNotFound();
    }
}
