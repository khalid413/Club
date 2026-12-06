<?php

namespace Tests\Feature;

use App\Models\ClubEvent;
use App\Models\EventCoordinator;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class EventCoordinatorTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutDefer();
        Storage::fake('public');
        Storage::fake('local');
    }

    private function account(string $role = 'member'): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid()]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    private function event(array $attributes = []): array
    {
        return ['title' => 'Debate night', 'description' => 'Bring arguments', 'starts_at' => now()->addDays(5)->toIso8601String(), ...$attributes];
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    private function coordinator(array $attributes = []): array
    {
        return [
            'name' => 'Sara Bennani',
            'photo' => UploadedFile::fake()->image('sara.jpg'),
            'translations' => ['fr' => ['role' => 'Présidente', 'description' => 'Elle coordonne.'], 'ar' => ['role' => 'الرئيسة', 'description' => '']],
            'email' => 'sara@example.com',
            'phone' => '+212 6 12 34 56 78',
            ...$attributes,
        ];
    }

    /**
     * @param  array<string, mixed>  $fields
     */
    private function saveEvent(array $fields, ?int $id = null): TestResponse
    {
        return $this->post('/api/admin/events'.($id ? '/'.$id : ''), $this->event($fields), ['Accept' => 'application/json']);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function publicCoordinators(int $eventId): array
    {
        $record = collect($this->getJson('/api/public/site')->json('contents'))->firstWhere('event_id', $eventId);

        return $record['coordinators'] ?? [];
    }

    private function storedPhoto(string $name): string
    {
        return UploadedFile::fake()->image($name)->store('events/coordinators', 'public');
    }

    public function test_an_admin_creates_an_event_with_coordinators_shown_on_the_public_site(): void
    {
        $this->actingAs($this->account('admin'));
        $second = $this->coordinator(['name' => 'Omar Tazi', 'photo' => null, 'translations' => null, 'email' => null, 'phone' => null]);
        $id = $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => [$this->coordinator(), $second]])->assertCreated()->json('id');

        $stored = ClubEvent::findOrFail($id)->coordinators;
        $this->assertSame(['Sara Bennani', 'Omar Tazi'], $stored->pluck('name')->all());
        Storage::disk('public')->assertExists($stored[0]->photo);
        $this->assertNull($stored[1]->photo);

        $public = $this->publicCoordinators($id);
        $this->assertCount(2, $public);
        $this->assertSame('sara@example.com', $public[0]['contact_email']);
        $this->assertSame('+212 6 12 34 56 78', $public[0]['contact_phone']);
        $this->assertSame('Présidente', $public[0]['translations']['en']['summary']);
        $this->assertSame('الرئيسة', $public[0]['translations']['ar']['summary']);
        $this->assertSame('Elle coordonne.', $public[0]['translations']['ar']['body']);
        $this->assertSame('Omar Tazi', $public[1]['translations']['fr']['title']);
        $this->assertNull($public[1]['cover']);
    }

    public function test_editing_keeps_updates_replaces_and_removes_coordinators(): void
    {
        $this->actingAs($this->account('admin'));
        $event = ClubEvent::create($this->event());
        $sara = EventCoordinator::factory()->create(['event_id' => $event->id, 'name' => 'Sara', 'photo' => $this->storedPhoto('a.jpg')]);
        $omar = EventCoordinator::factory()->create(['event_id' => $event->id, 'name' => 'Omar', 'position' => 1, 'photo' => $this->storedPhoto('b.jpg')]);
        $nour = EventCoordinator::factory()->create(['event_id' => $event->id, 'name' => 'Nour', 'position' => 2, 'photo' => $this->storedPhoto('c.jpg')]);

        $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => [
            ['id' => $nour->id, 'name' => 'Nour El Fassi', 'remove_photo' => 1],
            ['id' => $sara->id, 'name' => 'Sara', 'photo' => UploadedFile::fake()->image('new.jpg')],
            ['name' => 'Adam', 'email' => '', 'phone' => ''],
        ]], $event->id)->assertOk();

        $coordinators = $event->fresh()->coordinators;
        $this->assertSame(['Nour El Fassi', 'Sara', 'Adam'], $coordinators->pluck('name')->all());
        $this->assertNull($coordinators[0]->photo);
        $this->assertNotSame($sara->photo, $coordinators[1]->photo);
        $this->assertNull($coordinators[2]->email);
        Storage::disk('public')->assertMissing([$sara->photo, $omar->photo, $nour->photo]);
        Storage::disk('public')->assertExists($coordinators[1]->photo);
        $this->assertDatabaseMissing('event_coordinators', ['id' => $omar->id]);
    }

    public function test_saving_an_event_without_the_coordinator_step_leaves_them_untouched(): void
    {
        $this->actingAs($this->account('admin'));
        $event = ClubEvent::create($this->event());
        EventCoordinator::factory()->create(['event_id' => $event->id]);

        $this->saveEvent(['title' => 'Renamed'], $event->id)->assertOk();
        $this->assertCount(1, $event->fresh()->coordinators);

        $this->saveEvent(['sync_coordinators' => 1], $event->id)->assertOk();
        $this->assertCount(0, $event->fresh()->coordinators);
    }

    public function test_coordinator_details_are_validated(): void
    {
        $this->actingAs($this->account('admin'));
        $post = fn (array $coordinator) => $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => [$coordinator]]);

        $post(['name' => ''])->assertUnprocessable()->assertJsonValidationErrors('coordinators.0.name');
        $post(['name' => 'A', 'email' => 'not-an-email'])->assertUnprocessable()->assertJsonValidationErrors('coordinators.0.email');
        $post(['name' => 'A', 'email' => 'a?bcc=x%40evil.com&body=z@example.com'])->assertUnprocessable()->assertJsonValidationErrors('coordinators.0.email');
        $post(['name' => 'A', 'phone' => 'call me'])->assertUnprocessable()->assertJsonValidationErrors('coordinators.0.phone');
        $post(['name' => 'A', 'photo' => UploadedFile::fake()->create('x.svg', 1, 'image/svg+xml')])->assertUnprocessable()->assertJsonValidationErrors('coordinators.0.photo');
        $post(['name' => 'A', 'photo' => UploadedFile::fake()->image('big.jpg')->size(6000)])->assertUnprocessable()->assertJsonValidationErrors('coordinators.0.photo');
        $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => array_fill(0, 13, ['name' => 'A'])])->assertUnprocessable()->assertJsonValidationErrors('coordinators');
        $this->assertDatabaseCount('events', 0);
    }

    public function test_coordinators_are_not_exposed_for_private_events_or_to_members(): void
    {
        $admin = $this->account('admin');
        $member = $this->account();
        $this->actingAs($admin);
        $private = $this->saveEvent(['recipients' => [$member->id], 'sync_coordinators' => 1, 'coordinators' => [$this->coordinator()]])->assertCreated()->json('id');
        $open = $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => [$this->coordinator()]])->assertCreated()->json('id');

        $public = $this->getJson('/api/public/site')->assertOk()->json('contents');
        $this->assertNull(collect($public)->firstWhere('event_id', $private));
        $this->assertCount(1, collect($public)->firstWhere('event_id', $open)['coordinators']);

        $adminEvents = $this->getJson('/api/events')->assertOk()->json();
        $this->assertCount(2, collect($adminEvents)->filter(fn (array $event): bool => ($event['coordinators'] ?? []) !== []));

        $this->actingAs($member);
        $events = $this->getJson('/api/events')->assertOk()->json();
        $this->assertCount(2, $events);
        $this->assertSame([], collect($events)->filter(fn (array $event): bool => array_key_exists('coordinators', $event))->all());
        $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => [$this->coordinator()]])->assertForbidden();
    }

    public function test_deleting_an_event_deletes_its_coordinator_photos(): void
    {
        $this->actingAs($this->account('admin'));
        $id = $this->saveEvent(['sync_coordinators' => 1, 'coordinators' => [$this->coordinator()]])->json('id');
        $photo = ClubEvent::findOrFail($id)->coordinators()->value('photo');
        Storage::disk('public')->assertExists($photo);

        $this->deleteJson('/api/admin/events/'.$id)->assertOk();

        Storage::disk('public')->assertMissing($photo);
        $this->assertDatabaseCount('event_coordinators', 0);
    }
}
