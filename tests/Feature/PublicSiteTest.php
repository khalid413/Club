<?php

namespace Tests\Feature;

use App\Models\ClubEvent;
use App\Models\User;
use Database\Seeders\PublicSiteSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicSiteTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin', 'status' => 'active']);
    }

    private function payload(array $attributes = []): array
    {
        return ['kind' => 'news', 'slug' => 'club-news', 'published' => false, 'position' => 0, 'translations' => ['fr' => ['title' => 'Notre club', 'summary' => 'Les nouvelles du club', 'body' => 'Texte français'], 'ar' => ['title' => 'نادينا', 'summary' => 'أخبار النادي', 'body' => 'النص العربي'], 'en' => ['title' => 'Our club', 'summary' => 'Club news', 'body' => 'English content']], ...$attributes];
    }

    public function test_public_pages_and_space_have_separate_entries_and_unknown_pages_are_404(): void
    {
        foreach (['/', '/about', '/programs', '/activities', '/albums', '/news', '/achievements', '/contact', '/privacy'] as $path) {
            $this->get($path)->assertOk()->assertSee('public-root');
        }
        $this->get('/space')->assertOk()->assertSee('id="root"', false);
        $this->get('/about?lang=ar')->assertSee('dir="rtl"', false);
        $this->get('/not-a-page')->assertNotFound();
        $this->get('/news/missing')->assertNotFound();
    }

    public function test_drafts_are_hidden_and_publishing_requires_three_translations(): void
    {
        $admin = $this->admin();
        $data = $this->payload();
        $id = $this->actingAs($admin)->postJson('/api/admin/site/content', $data)->assertCreated()->json('id');
        $this->getJson('/api/public/site')->assertOk()->assertJsonCount(0, 'contents');
        $this->get('/news/club-news')->assertNotFound();
        $invalid = $data;
        $invalid['published'] = true;
        $invalid['translations']['ar']['title'] = '';
        $this->patchJson('/api/admin/site/content/'.$id, $invalid)->assertUnprocessable()->assertJsonValidationErrors('translations.ar.title');
        $this->assertDatabaseHas('site_contents', ['id' => $id, 'published' => false]);
        $this->patchJson('/api/admin/site/content/'.$id, [...$data, 'published' => true])->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('contents.0.translations.ar.title', 'نادينا')->assertJsonCount(1, 'contents');
        $this->get('/news/club-news')->assertOk();
        $this->patchJson('/api/admin/site/content/'.$id, $data)->assertOk();
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents');
        $this->get('/news/club-news')->assertNotFound();
    }

    public function test_only_active_unbanned_admins_can_manage_public_content(): void
    {
        $this->getJson('/api/admin/site')->assertUnauthorized();
        foreach ([['role' => 'member'], ['role' => 'staff'], ['role' => 'admin', 'banned_at' => now()], ['role' => 'admin', 'status' => 'suspended']] as $attributes) {
            $account = User::factory()->create(['status' => 'active', ...$attributes]);
            $this->actingAs($account)->getJson('/api/admin/site')->assertForbidden();
            $this->postJson('/api/admin/site/content', $this->payload())->assertForbidden();
            $this->patchJson('/api/admin/site/contact', [])->assertForbidden();
        }
        $this->assertDatabaseCount('site_contents', 0);
    }

    public function test_album_uploads_stay_private_until_published_and_cannot_cross_content_boundaries(): void
    {
        Storage::fake('local');
        $admin = $this->admin();
        $data = $this->payload(['kind' => 'album']);
        $id = $this->actingAs($admin)->postJson('/api/admin/site/content', $data)->json('id');
        $other = $this->postJson('/api/admin/site/content', $this->payload(['slug' => 'other']))->json('id');
        $photo = $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => UploadedFile::fake()->image('photo.jpg'), 'captions' => ['fr' => 'Photo', 'ar' => 'صورة', 'en' => 'Photo'], 'cover' => '1'], ['Accept' => 'application/json'])->assertCreated()->json('id');
        $path = DB::table('site_photos')->where('id', $photo)->value('path');
        Storage::disk('local')->assertExists($path);
        $this->get('/site-media/'.$photo)->assertOk();
        $this->deleteJson('/api/admin/site/content/'.$other.'/photos/'.$photo)->assertNotFound();
        $this->actingAs(User::factory()->create(['status' => 'active']))->get('/site-media/'.$photo)->assertNotFound();
        $this->actingAs($admin)->patchJson('/api/admin/site/content/'.$id, [...$data, 'published' => true])->assertOk();
        $this->actingAs(User::factory()->create(['status' => 'active']))->get('/site-media/'.$photo)->assertOk();
        $this->getJson('/api/public/site')->assertJsonMissingPath('contents.0.photos.0.path')->assertJsonPath('contents.0.photos.0.url', '/site-media/'.$photo);
        $this->actingAs($admin)->deleteJson('/api/admin/site/content/'.$id.'/photos/'.$photo)->assertOk();
        Storage::disk('local')->assertMissing($path);
        $this->assertDatabaseHas('site_contents', ['id' => $id, 'cover' => null]);
        $this->get('/site-media/'.$photo)->assertNotFound();
    }

    public function test_invalid_uploads_and_unsafe_contact_links_are_rejected(): void
    {
        Storage::fake('local');
        $id = $this->actingAs($this->admin())->postJson('/api/admin/site/content', $this->payload())->json('id');
        $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => UploadedFile::fake()->create('script.svg', 1, 'image/svg+xml'), 'captions' => ['fr' => 'A', 'ar' => 'B', 'en' => 'C'], 'cover' => '1'], ['Accept' => 'application/json'])->assertUnprocessable();
        $this->assertDatabaseCount('site_photos', 0);
        $this->patchJson('/api/admin/site/contact', ['email' => 'contact@example.com', 'address' => ['fr' => '', 'ar' => '', 'en' => ''], 'instagram' => 'javascript:alert(1)'])->assertUnprocessable()->assertJsonValidationErrors('instagram');
        $this->patchJson('/api/admin/site/contact', ['email' => 'contact@example.com', 'phone' => '+212600000000', 'address' => ['fr' => 'Adresse', 'ar' => 'عنوان', 'en' => 'Address'], 'instagram' => 'https://instagram.com/example'])->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('contact.address.ar', 'عنوان');
    }

    public function test_private_events_are_never_disclosed_even_after_publication(): void
    {
        $admin = $this->admin();
        $member = User::factory()->create();
        $event = ClubEvent::create(['title' => 'Private title', 'description' => 'Private description', 'starts_at' => now()->addDay()]);
        $event->recipients()->attach($member);
        $data = $this->payload(['kind' => 'activity', 'published' => true, 'starts_at' => now()->addDay()->toIso8601String(), 'event_id' => $event->id]);
        $this->actingAs($admin)->postJson('/api/admin/site/content', $data)->assertUnprocessable();
        $this->getJson('/api/admin/site')->assertJsonCount(0, 'events');
        $event->recipients()->detach();
        $id = $this->postJson('/api/admin/site/content', $data)->assertCreated()->json('id');
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents')->assertJsonMissingPath('contents.0.recipients');
        $event->recipients()->attach($member);
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents');
        $this->get('/activities/club-news')->assertNotFound();
    }

    public function test_main_pages_and_addresses_are_protected_and_seeding_preserves_edits(): void
    {
        $this->seed(PublicSiteSeeder::class);
        $home = DB::table('site_contents')->where('slug', 'home')->first();
        $this->actingAs($this->admin())->deleteJson('/api/admin/site/content/'.$home->id)->assertUnprocessable();
        $data = $this->payload(['kind' => 'page', 'slug' => 'home']);
        $this->patchJson('/api/admin/site/content/'.$home->id, $data)->assertUnprocessable();
        $this->patchJson('/api/admin/site/content/'.$home->id, [...$data, 'published' => true])->assertOk();
        $this->patchJson('/api/admin/site/content/'.$home->id, [...$data, 'published' => true, 'slug' => 'changed'])->assertUnprocessable();
        $this->seed(PublicSiteSeeder::class);
        $this->getJson('/api/public/site')->assertJsonFragment(['title' => 'Our club']);
    }

    public function test_public_feed_only_reveals_session_presence_not_member_details(): void
    {
        $this->getJson('/api/public/site')->assertOk()->assertJsonPath('has_space', false)->assertJsonMissingPath('user');
        $member = User::factory()->create(['status' => 'active', 'banned_at' => now()]);
        $this->actingAs($member)->getJson('/api/public/site')->assertJsonPath('has_space', true)->assertDontSee($member->email);
    }

    public function test_public_events_are_listed_automatically_and_follow_edits_privacy_and_deletion(): void
    {
        $event = ClubEvent::create(['title' => 'Workshop', 'description' => 'Learn together', 'location' => 'Club room', 'starts_at' => now()->addDays(2), 'cover' => 'events/workshop.jpg']);
        $slug = 'event-'.$event->id;
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents')->assertJsonPath('contents.0.slug', $slug)->assertJsonPath('contents.0.translations.fr.title', 'Workshop')->assertJsonPath('contents.0.location', 'Club room')->assertJsonMissingPath('contents.0.bookings')->assertJsonMissingPath('contents.0.recipients');
        $this->get('/activities/'.$slug)->assertOk();
        $event->update(['title' => 'Updated workshop', 'location' => 'New room', 'starts_at' => now()->addDays(4)]);
        $this->getJson('/api/public/site')->assertJsonPath('contents.0.translations.en.title', 'Updated workshop')->assertJsonPath('contents.0.location', 'New room')->assertJsonPath('contents.0.starts_at', $event->fresh()->starts_at->toIso8601String());
        $event->recipients()->attach(User::factory()->create());
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents');
        $this->get('/activities/'.$slug)->assertNotFound();
        $event->recipients()->detach();
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents');
        $event->delete();
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents');
        $this->get('/activities/'.$slug)->assertNotFound();
    }

    public function test_linked_activities_do_not_duplicate_events_and_use_the_live_event_date(): void
    {
        $event = ClubEvent::create(['title' => 'Event', 'description' => 'Description', 'starts_at' => now()->addDay()]);
        $payload = $this->payload(['kind' => 'activity', 'event_id' => $event->id, 'starts_at' => now()->addDay()->toIso8601String(), 'published' => true]);
        $this->actingAs($this->admin())->postJson('/api/admin/site/content', $payload)->assertCreated();
        $event->update(['starts_at' => now()->addWeek()]);
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents')->assertJsonPath('contents.0.slug', 'club-news')->assertJsonPath('contents.0.starts_at', $event->fresh()->starts_at->toIso8601String());
        $this->postJson('/api/admin/site/content', [...$payload, 'slug' => 'event-'.$event->id])->assertUnprocessable();
    }

    public function test_capacity_limited_events_are_hidden_in_feed_details_and_linked_content(): void
    {
        $open = ClubEvent::create(['title' => 'Ideas worth sharing', 'description' => 'Everyone is welcome.', 'starts_at' => now()->addDay()]);
        $limited = ClubEvent::create(['title' => 'Limited workshop', 'description' => 'Members only', 'starts_at' => now()->addDay(), 'capacity' => 20]);
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents')->assertJsonPath('contents.0.event_id', $open->id)->assertDontSee('Limited workshop');
        $this->get('/activities/event-'.$limited->id)->assertNotFound();
        $payload = $this->payload(['kind' => 'activity', 'published' => true, 'starts_at' => now()->addDay()->toIso8601String(), 'event_id' => $limited->id]);
        $this->actingAs($this->admin())->postJson('/api/admin/site/content', $payload)->assertUnprocessable();
        $this->getJson('/api/admin/site')->assertJsonCount(1, 'events')->assertJsonPath('events.0.id', $open->id);
        $this->postJson('/api/admin/site/content', [...$payload, 'event_id' => $open->id])->assertCreated();
        $open->update(['capacity' => 10]);
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents');
        $this->get('/activities/club-news')->assertNotFound();
        $this->get('/activities/event-'.$open->id)->assertNotFound();
        $open->update(['capacity' => null]);
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents');
    }

    public function test_about_sections_and_team_members_can_be_edited_published_and_removed(): void
    {
        $this->seed(PublicSiteSeeder::class);
        $mission = DB::table('site_contents')->where('kind', 'about-section')->where('slug', 'mission')->first();
        $this->assertNotNull($mission);
        $this->actingAs($this->admin());
        $payload = $this->payload(['kind' => 'about-section', 'slug' => 'mission', 'published' => true]);
        $this->patchJson('/api/admin/site/content/'.$mission->id, $payload)->assertOk();
        $this->seed(PublicSiteSeeder::class);
        $this->assertSame('Notre club', json_decode(DB::table('site_contents')->where('id', $mission->id)->value('translations'), true)['fr']['title']);
        $this->postJson('/api/admin/site/content', [...$payload, 'slug' => 'unsupported'])->assertUnprocessable();
        $member = $this->payload(['kind' => 'team', 'slug' => 'team-member']);
        $id = $this->postJson('/api/admin/site/content', $member)->assertCreated()->json('id');
        $this->getJson('/api/public/site')->assertJsonMissing(['slug' => 'team-member']);
        $this->patchJson('/api/admin/site/content/'.$id, [...$member, 'published' => true])->assertOk();
        $this->getJson('/api/public/site')->assertJsonFragment(['slug' => 'team-member']);
        $this->deleteJson('/api/admin/site/content/'.$id)->assertOk();
        $this->getJson('/api/public/site')->assertJsonMissing(['slug' => 'team-member']);
    }
}
