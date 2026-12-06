<?php

namespace Tests\Feature;

use App\Models\ClubEvent;
use App\Models\User;
use App\Notifications\ClubNotifier;
use App\Notifications\EventDateAnnounced;
use App\Notifications\EventPublished;
use App\Notifications\EventReminder;
use App\Notifications\FeedbackReceived;
use App\Notifications\FeedbackReplied;
use App\Notifications\MembershipRequested;
use App\Notifications\StarsAwarded;
use App\Notifications\TestNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class ClubNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutDefer();
    }

    private function account(string $role = 'member', array $attributes = []): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid(), ...$attributes]);
    }

    public function test_active_admins_are_notified_of_membership_requests_and_staff_of_feedback(): void
    {
        Notification::fake();
        Storage::fake('public');
        $admin = $this->account('admin');
        $bannedAdmin = $this->account('admin', ['banned_at' => now()]);
        $staff = $this->account('staff');
        $member = $this->account();

        $this->postJson('/api/register', ['name' => 'Salma Idrissi', 'email' => 'salma@example.com', 'phone' => '+212622222222', 'photo' => UploadedFile::fake()->image('salma.jpg')])->assertCreated();
        $this->actingAs($member)->postJson('/api/complaints', ['subject' => 'Room too small', 'body' => 'We were standing.'])->assertCreated();

        Notification::assertSentTo($admin, MembershipRequested::class, fn (MembershipRequested $notification): bool => $notification->applicant->name === 'Salma Idrissi');
        Notification::assertSentTo($admin, FeedbackReceived::class, fn (FeedbackReceived $notification): bool => $notification->toArray($admin)['texts']['en']['body'] === $member->name.' · Room too small');
        Notification::assertSentTo($staff, FeedbackReceived::class);
        Notification::assertNotSentTo([$bannedAdmin, $staff, $member], MembershipRequested::class);
        Notification::assertNotSentTo([$bannedAdmin, $member], FeedbackReceived::class);
    }

    public function test_new_future_events_notify_invited_members_or_every_active_member_once(): void
    {
        Notification::fake();
        $admin = $this->account('admin');
        $member = $this->account();
        $other = $this->account();
        $pending = $this->account('member', ['status' => 'pending']);
        $banned = $this->account('member', ['banned_at' => now()]);
        $this->actingAs($admin);
        $open = ['title' => 'Open evening', 'description' => 'Everyone is welcome', 'starts_at' => now()->addDays(3)->toIso8601String()];

        $event = $this->postJson('/api/admin/events', $open)->assertCreated()->json();
        Notification::assertSentTo([$member, $other], EventPublished::class);
        Notification::assertNotSentTo([$pending, $banned, $admin], EventPublished::class);

        $this->postJson('/api/admin/events/'.$event['id'], [...$open, 'title' => 'Renamed'])->assertOk();
        Notification::assertSentToTimes($member, EventPublished::class, 1);

        $this->postJson('/api/admin/events', [...$open, 'title' => 'Invite only', 'recipients' => [$other->id]])->assertCreated();
        Notification::assertSentToTimes($other, EventPublished::class, 2);
        Notification::assertSentToTimes($member, EventPublished::class, 1);

        $this->postJson('/api/admin/events', [...$open, 'title' => 'Already over', 'starts_at' => now()->subDay()->toIso8601String()])->assertCreated();
        Notification::assertSentToTimes($member, EventPublished::class, 1);
    }

    public function test_open_events_also_reach_the_other_staff_and_admins_but_not_the_author(): void
    {
        Notification::fake();
        $author = $this->account('admin');
        $otherAdmin = $this->account('admin');
        $staff = $this->account('staff');
        $member = $this->account();
        $this->actingAs($author);
        $open = ['title' => 'Open evening', 'description' => 'Everyone is welcome', 'starts_at' => now()->addDays(3)->toIso8601String()];

        $this->postJson('/api/admin/events', $open)->assertCreated();
        Notification::assertSentTo([$otherAdmin, $staff, $member], EventPublished::class);
        Notification::assertNotSentTo($author, EventPublished::class);

        $this->postJson('/api/admin/events', [...$open, 'title' => 'Invite only', 'recipients' => [$member->id]])->assertCreated();
        Notification::assertSentToTimes($member, EventPublished::class, 2);
        Notification::assertSentToTimes($staff, EventPublished::class, 1);
    }

    public function test_a_member_can_send_themselves_a_test_notification(): void
    {
        Notification::fake();
        $member = $this->account();

        $this->actingAs($member)->postJson('/api/notifications/test')->assertOk()->assertJson(['ok' => true, 'devices' => 0]);

        Notification::assertSentTo($member, TestNotification::class);
    }

    public function test_events_with_selected_members_invite_only_them_including_members_added_later(): void
    {
        Notification::fake();
        $admin = $this->account('admin');
        [$first, $second, $later, $outsider] = [$this->account(), $this->account(), $this->account(), $this->account()];
        $banned = $this->account('member', ['banned_at' => now()]);
        $this->actingAs($admin);
        $event = ['title' => 'Leadership retreat', 'description' => 'Selected members only', 'starts_at' => now()->addDays(3)->toIso8601String(), 'recipients' => [$first->id, $second->id, $banned->id]];

        $id = $this->postJson('/api/admin/events', $event)->assertCreated()->json('id');
        Notification::assertSentTo([$first, $second], EventPublished::class, fn (EventPublished $notification): bool => $notification->invitation && $notification->toArray($first)['texts']['fr']['title'] === 'Tu es invité(e) à un événement');
        Notification::assertNotSentTo([$outsider, $later, $banned], EventPublished::class);

        $this->postJson('/api/admin/events/'.$id, [...$event, 'recipients' => [$first->id, $later->id]])->assertOk();
        Notification::assertSentToTimes($later, EventPublished::class, 1);
        Notification::assertSentToTimes($first, EventPublished::class, 1);
        Notification::assertNotSentTo($outsider, EventPublished::class);

        $this->travelTo(now()->addDays(2)->setTime(18, 0));
        $this->artisan('club:send-event-reminders')->assertSuccessful();
        Notification::assertSentTo([$first, $later], EventReminder::class);
        Notification::assertNotSentTo([$second, $outsider], EventReminder::class);
    }

    public function test_events_can_be_announced_without_a_date_and_members_hear_when_it_is_set(): void
    {
        Notification::fake();
        $admin = $this->account('admin');
        $member = $this->account();
        $this->actingAs($admin);
        $soon = ['title' => 'Summer trip', 'description' => 'Details soon', 'date_coming_soon' => '1'];

        $this->postJson('/api/admin/events', [...$soon, 'date_coming_soon' => '0'])->assertJsonValidationErrors('starts_at');
        $event = $this->postJson('/api/admin/events', $soon)->assertCreated()->json();
        $this->assertNull(ClubEvent::find($event['id'])->starts_at);
        Notification::assertSentTo($member, EventPublished::class, fn (EventPublished $notification): bool => $notification->toArray($member)['texts']['fr']['body'] === 'Summer trip · Date à venir');

        $dated = ClubEvent::create(['title' => 'Workshop', 'description' => 'Dated', 'starts_at' => now()->addDays(10)]);
        $this->actingAs($member)->getJson('/api/events')->assertJsonPath('0.id', $dated->id)->assertJsonPath('1.id', $event['id'])->assertJsonPath('1.starts_at', null);
        $this->postJson('/api/events/'.$event['id'].'/book')->assertOk()->assertJsonPath('booked', true);

        $this->travelTo(now()->addDays(9)->setTime(18, 0));
        $this->artisan('club:send-event-reminders')->assertSuccessful();
        Notification::assertNotSentTo($member, EventReminder::class, fn (EventReminder $notification): bool => $notification->event->id === $event['id']);

        $date = now()->addDays(5)->toIso8601String();
        $this->actingAs($admin)->postJson('/api/admin/events/'.$event['id'], [...$soon, 'date_coming_soon' => '0', 'starts_at' => $date])->assertOk();
        $this->postJson('/api/admin/events/'.$event['id'], [...$soon, 'date_coming_soon' => '0', 'starts_at' => now()->addDays(6)->toIso8601String()])->assertOk();
        Notification::assertSentToTimes($member, EventDateAnnounced::class, 1);
        Notification::assertSentToTimes($member, EventPublished::class, 1);
    }

    public function test_members_are_notified_of_their_stars_and_feedback_replies(): void
    {
        Notification::fake();
        $this->freezeTime();
        $admin = $this->account('admin');
        $member = $this->account();
        DB::table('attendances')->insert(['user_id' => $member->id, 'recorded_by' => $admin->id, 'day' => now()->toDateString(), 'checked_in_at' => now()]);
        $norm = $this->actingAs($admin)->postJson('/api/admin/norms', ['title' => 'Helping others', 'points' => 4, 'active' => true])->json('id');

        $this->postJson('/api/admin/users/'.$member->id.'/awards', ['day' => now()->toDateString(), 'norm_ids' => [$norm]])->assertCreated();
        $complaint = $this->actingAs($member)->postJson('/api/complaints', ['subject' => 'Late start', 'body' => 'It began late.'])->json('id');
        $this->actingAs($admin)->patchJson('/api/admin/complaints/'.$complaint, ['reply' => 'Sorry, fixed.', 'status' => 'resolved'])->assertOk();

        Notification::assertSentTo($member, StarsAwarded::class, fn (StarsAwarded $notification): bool => $notification->toArray($member)['texts']['fr']['body'] === '+4 points · Helping others' && $notification->page() === 'profile');
        Notification::assertSentTo($member, FeedbackReplied::class, fn (FeedbackReplied $notification): bool => $notification->resolved && $notification->subject === 'Late start');
        Notification::assertNotSentTo($admin, StarsAwarded::class);
    }

    public function test_reminders_reach_booked_and_invited_members_once_the_day_before(): void
    {
        Notification::fake();
        $this->travelTo(now(config('app.timezone'))->setTime(18, 0));
        $booked = $this->account();
        $invited = $this->account();
        $bystander = $this->account();
        $tomorrow = ClubEvent::create(['title' => 'Debate night', 'description' => 'Bring arguments', 'starts_at' => now()->addDay()->setTime(17, 30)]);
        $tomorrow->bookings()->attach($booked);
        $tomorrow->recipients()->attach($invited);
        $later = ClubEvent::create(['title' => 'Next week', 'description' => 'Later', 'starts_at' => now()->addDays(7)]);
        $later->bookings()->attach($booked);

        $this->artisan('club:send-event-reminders')->assertSuccessful();
        $this->artisan('club:send-event-reminders')->assertSuccessful();

        Notification::assertSentToTimes($booked, EventReminder::class, 1);
        Notification::assertSentToTimes($invited, EventReminder::class, 1);
        Notification::assertNotSentTo($bystander, EventReminder::class);
        Notification::assertSentTo($booked, EventReminder::class, fn (EventReminder $notification): bool => $notification->event->is($tomorrow));
        $this->assertNotNull($tomorrow->fresh()->reminder_sent_at);
        $this->assertNull($later->fresh()->reminder_sent_at);
    }

    public function test_members_read_only_their_own_notifications_and_can_mark_them_read(): void
    {
        $member = $this->account();
        $other = $this->account();
        ClubNotifier::deliver(collect([$member, $other]), new FeedbackReplied('Late start', false));
        $this->travel(1)->minute();
        ClubNotifier::deliver(collect([$member]), new FeedbackReplied('Noise', true));

        $feed = $this->actingAs($member)->getJson('/api/notifications')->assertOk()->assertJsonPath('unread', 2)->assertJsonCount(2, 'notifications');
        $this->assertSame('feedback.replied', $feed->json('notifications.0.type'));
        $this->assertSame('complaints', $feed->json('notifications.0.data.page'));
        $this->assertSame('تمت المعالجة · Noise', $feed->json('notifications.0.data.texts.ar.body'));

        $this->postJson('/api/notifications/read', ['id' => $feed->json('notifications.1.id')])->assertOk()->assertJsonPath('unread', 1);
        $this->postJson('/api/notifications/read', ['id' => $other->notifications()->first()->id])->assertOk()->assertJsonPath('unread', 1);
        $this->assertNull($other->notifications()->first()->read_at);
        $this->postJson('/api/notifications/read')->assertOk()->assertJsonPath('unread', 0);
        $this->getJson('/api/notifications')->assertJsonPath('unread', 0)->assertJsonCount(0, 'notifications');
    }

    public function test_devices_subscribe_to_push_in_the_members_language_and_unsubscribe(): void
    {
        $subscription = ['endpoint' => 'https://push.example.com/device-1', 'keys' => ['p256dh' => 'public-key', 'auth' => 'auth-token'], 'content_encoding' => 'aes128gcm', 'locale' => 'ar'];
        $this->postJson('/api/push-subscriptions', $subscription)->assertUnauthorized();
        $member = $this->account();

        $this->actingAs($member)->postJson('/api/push-subscriptions', [...$subscription, 'endpoint' => 'http://push.example.com/insecure'])->assertJsonValidationErrors('endpoint');
        $this->postJson('/api/push-subscriptions', [...$subscription, 'locale' => 'de'])->assertJsonValidationErrors('locale');
        $this->postJson('/api/push-subscriptions', $subscription)->assertOk();

        $this->assertDatabaseHas('push_subscriptions', ['subscribable_id' => $member->id, 'endpoint' => 'https://push.example.com/device-1']);
        $this->assertSame('ar', $member->fresh()->locale);
        $this->assertSame('ltr', (new FeedbackReplied('x', false))->toWebPush($this->account('member', ['locale' => 'en']), new FeedbackReplied('x', false))->toArray()['dir']);

        $this->deleteJson('/api/push-subscriptions', ['endpoint' => 'https://push.example.com/device-1'])->assertOk();
        $this->assertDatabaseCount('push_subscriptions', 0);
    }

    public function test_the_push_message_carries_the_unread_count_for_the_app_icon_badge(): void
    {
        $member = $this->account();
        $notification = new FeedbackReplied('x', false);
        $member->notify(clone $notification);
        $member->notify(clone $notification);

        $payload = $notification->toWebPush($member, $notification)->toArray();

        $this->assertSame(2, $payload['data']['unread']);
    }
}
