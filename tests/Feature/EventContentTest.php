<?php

namespace Tests\Feature;

use App\Models\ClubEvent;
use App\Models\User;
use App\Notifications\EventPublished;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EventContentTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin', 'status' => 'active']);
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    private function payload(array $attributes = []): array
    {
        return ['title' => 'Atelier de prise de parole', 'description' => 'Un atelier pour oser parler.', 'location' => 'Maison des jeunes', 'starts_at' => now()->addDays(5)->toIso8601String(), ...$attributes];
    }

    private function album(): int
    {
        return DB::table('site_contents')->insertGetId(['kind' => 'album', 'slug' => 'atelier-photos', 'translations' => json_encode(['fr' => ['title' => 'Atelier', 'summary' => 's', 'body' => '']]), 'published' => true, 'position' => 0, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_an_event_has_texts_in_three_languages_with_french_as_the_fallback(): void
    {
        $this->actingAs($this->admin());

        $id = $this->postJson('/api/admin/events', $this->payload(['translations' => [
            'ar' => ['title' => 'ورشة الخطابة', 'description' => 'ورشة لتعلم الكلام أمام الجمهور.'],
            'en' => ['title' => '  Public speaking workshop ', 'description' => ''],
        ]]))->assertCreated()->json('id');

        $this->assertSame(['ar' => ['title' => 'ورشة الخطابة', 'description' => 'ورشة لتعلم الكلام أمام الجمهور.'], 'en' => ['title' => 'Public speaking workshop']], ClubEvent::find($id)->translations);
        $texts = $this->getJson('/api/public/site')->json('contents.0.translations');
        $this->assertSame('Atelier de prise de parole', $texts['fr']['title']);
        $this->assertSame('ورشة الخطابة', $texts['ar']['title']);
        $this->assertSame('ورشة لتعلم الكلام أمام الجمهور.', $texts['ar']['body']);
        $this->assertSame('Public speaking workshop', $texts['en']['title']);
        $this->assertSame('Un atelier pour oser parler.', $texts['en']['body']);

        $this->postJson('/api/admin/events/'.$id, $this->payload())->assertOk();
        $this->assertNull(ClubEvent::find($id)->translations);
        $this->assertSame('Atelier de prise de parole', $this->getJson('/api/public/site')->json('contents.0.translations.en.title'));
    }

    public function test_translations_are_validated(): void
    {
        $this->actingAs($this->admin());

        $this->postJson('/api/admin/events', $this->payload(['translations' => ['de' => ['title' => 'Nein']]]))->assertJsonValidationErrors('translations');
        $this->postJson('/api/admin/events', $this->payload(['translations' => ['en' => ['title' => str_repeat('x', 151)]]]))->assertJsonValidationErrors('translations.en.title');
        $this->assertDatabaseCount('events', 0);
    }

    public function test_event_photos_are_added_removed_and_shown_on_the_public_site(): void
    {
        Storage::fake('public');
        $this->actingAs($this->admin());

        $id = $this->post('/api/admin/events', $this->payload(['photos' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.png')]]), ['Accept' => 'application/json'])->assertCreated()->json('id');
        $photos = ClubEvent::find($id)->photos;

        $this->assertCount(2, $photos);
        $this->assertCount(2, Storage::disk('public')->allFiles('events'));
        $this->getJson('/api/public/site')->assertJsonCount(2, 'contents.0.photos')->assertJsonPath('contents.0.photos.0.captions', ['fr' => '', 'ar' => '', 'en' => '']);
        $this->getJson('/api/events')->assertJsonCount(2, '0.photos');

        $this->post('/api/admin/events/'.$id, $this->payload(['remove_photos' => [$photos[0]->id], 'photos' => [UploadedFile::fake()->image('c.jpg')]]), ['Accept' => 'application/json'])->assertOk();
        $this->assertCount(2, ClubEvent::find($id)->photos);
        $this->assertDatabaseMissing('event_photos', ['id' => $photos[0]->id]);
        $this->assertCount(2, Storage::disk('public')->allFiles('events'));

        $this->postJson('/api/admin/events/'.$id, $this->payload(['photos' => ['not an image']]))->assertJsonValidationErrors('photos.0');
        $this->deleteJson('/api/admin/events/'.$id)->assertOk();
        $this->assertDatabaseCount('event_photos', 0);
        $this->assertSame([], Storage::disk('public')->allFiles('events'));
    }

    public function test_a_past_event_links_to_a_published_album(): void
    {
        $this->actingAs($this->admin());
        $album = $this->album();

        $id = $this->postJson('/api/admin/events', $this->payload(['album_id' => $album]))->assertCreated()->json('id');
        $this->assertSame($album, ClubEvent::find($id)->album_id);
        $this->getJson('/api/public/site')->assertJsonPath('contents.1.album_slug', 'atelier-photos');

        DB::table('site_contents')->where('id', $album)->update(['published' => false]);
        $this->getJson('/api/public/site')->assertJsonPath('contents.0.album_slug', null);

        $this->postJson('/api/admin/events/'.$id, $this->payload(['album_id' => 999]))->assertJsonValidationErrors('album_id');
        DB::table('site_contents')->where('id', $album)->delete();
        $this->assertNull(ClubEvent::find($id)->album_id);
    }

    public function test_members_are_notified_in_their_own_language(): void
    {
        Notification::fake();
        $member = User::factory()->create(['role' => 'member', 'status' => 'active']);
        $this->actingAs($this->admin());

        $this->postJson('/api/admin/events', $this->payload(['translations' => ['ar' => ['title' => 'ورشة الخطابة']]]))->assertCreated();

        Notification::assertSentTo($member, EventPublished::class, function (EventPublished $notification) use ($member): bool {
            $texts = $notification->toArray($member)['texts'];

            return str_contains($texts['fr']['body'], 'Atelier de prise de parole')
                && str_contains($texts['ar']['body'], 'ورشة الخطابة')
                && str_contains($texts['en']['body'], 'Atelier de prise de parole');
        });
    }
}
