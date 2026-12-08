<?php

namespace Tests\Feature;

use App\Models\ClubEvent;
use App\Models\User;
use Database\Seeders\SiteContentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicSiteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin', 'status' => 'active']);
    }

    private function payload(array $attributes = []): array
    {
        return ['kind' => 'team', 'slug' => 'club-news', 'published' => false, 'position' => 0, 'translations' => ['fr' => ['title' => 'Notre club', 'summary' => 'Les nouvelles du club', 'body' => 'Texte français'], 'ar' => ['title' => 'نادينا', 'summary' => 'أخبار النادي', 'body' => 'النص العربي'], 'en' => ['title' => 'Our club', 'summary' => 'Club news', 'body' => 'English content']], ...$attributes];
    }

    public function test_public_pages_and_space_have_separate_entries_and_unknown_pages_are_404(): void
    {
        foreach (['/', '/about', '/programs', '/activities', '/albums', '/news', '/contact', '/privacy'] as $path) {
            $this->get($path)->assertOk()->assertSee('public-root');
        }
        $this->get('/space')->assertOk()->assertSee('id="root"', false);
        $this->get('/about?lang=ar')->assertSee('dir="rtl"', false);
        $this->get('/not-a-page')->assertNotFound();
        $this->get('/news/missing')->assertNotFound();
    }

    public function test_the_admin_sets_a_hero_video_or_photo_that_visitors_can_load(): void
    {
        Storage::fake('local');
        $this->getJson('/api/public/site')->assertOk()->assertJsonPath('profile.hero', null);
        $this->get('/site-hero')->assertNotFound();

        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active']))
            ->post('/api/admin/site/hero', ['media' => UploadedFile::fake()->image('hero.jpg')], ['Accept' => 'application/json'])
            ->assertForbidden();

        $admin = $this->admin();
        $this->actingAs($admin);
        $this->postJson('/api/admin/site/hero', ['media' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')])->assertUnprocessable()->assertJsonValidationErrors('media');

        $this->postJson('/api/admin/site/hero', ['media' => UploadedFile::fake()->image('big.jpg')->size(9000)])->assertUnprocessable()->assertJsonValidationErrors('media');

        $this->postJson('/api/admin/site/hero', ['media' => UploadedFile::fake()->create('intro.mp4', 500, 'video/mp4')])->assertOk()->assertJsonPath('type', 'video');
        $video = $this->getJson('/api/public/site')->json('profile.hero');
        $this->assertSame('video', $video['type']);
        $this->assertStringStartsWith('/site-hero?v=', $video['url']);
        $this->get($video['url'])->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertCount(1, Storage::disk('local')->files('site/hero'));

        $this->postJson('/api/admin/site/hero', ['media' => UploadedFile::fake()->image('hero.jpg', 1600, 900)])->assertOk()->assertJsonPath('type', 'image');
        $this->assertCount(1, Storage::disk('local')->files('site/hero'));
        $this->getJson('/api/admin/site')->assertJsonPath('profile.hero.type', 'image');

        $this->deleteJson('/api/admin/site/hero')->assertOk();
        $this->assertCount(0, Storage::disk('local')->files('site/hero'));
        $this->getJson('/api/public/site')->assertJsonPath('profile.hero', null);
    }

    public function test_the_admin_sets_a_separate_hero_for_phones(): void
    {
        Storage::fake('local');
        $this->getJson('/api/public/site')->assertOk()->assertJsonPath('profile.hero_mobile', null);
        $this->get('/site-hero-mobile')->assertNotFound();

        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active']))
            ->post('/api/admin/site/hero/mobile', ['media' => UploadedFile::fake()->image('tall.jpg')], ['Accept' => 'application/json'])
            ->assertForbidden();

        $this->actingAs($this->admin());
        $this->postJson('/api/admin/site/hero', ['media' => UploadedFile::fake()->image('wide.jpg', 1600, 900)])->assertOk();
        $this->postJson('/api/admin/site/hero/mobile', ['media' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')])->assertUnprocessable()->assertJsonValidationErrors('media');

        $this->postJson('/api/admin/site/hero/mobile', ['media' => UploadedFile::fake()->image('tall.jpg', 900, 1600)])->assertOk()->assertJsonPath('type', 'image');
        $profile = $this->getJson('/api/public/site')->json('profile');
        $this->assertSame('image', $profile['hero']['type']);
        $this->assertStringStartsWith('/site-hero-mobile?v=', $profile['hero_mobile']['url']);
        $this->get($profile['hero_mobile']['url'])->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertCount(2, Storage::disk('local')->files('site/hero'));

        $this->postJson('/api/admin/site/hero/mobile', ['media' => UploadedFile::fake()->image('tall2.jpg', 900, 1600)])->assertOk();
        $this->assertCount(2, Storage::disk('local')->files('site/hero'));

        $this->deleteJson('/api/admin/site/hero/mobile')->assertOk();
        $this->assertCount(1, Storage::disk('local')->files('site/hero'));
        $this->getJson('/api/public/site')->assertJsonPath('profile.hero_mobile', null)->assertJsonPath('profile.hero.type', 'image');
    }

    public function test_a_highlight_photo_is_public_only_once_the_highlights_are_saved_with_it(): void
    {
        Storage::fake('local');
        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active']))
            ->post('/api/admin/site/highlight-photo', ['photo' => UploadedFile::fake()->image('forum.jpg')], ['Accept' => 'application/json'])
            ->assertForbidden();

        $this->actingAs($this->admin());
        $this->postJson('/api/admin/site/highlight-photo', ['photo' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')])->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->postJson('/api/admin/site/highlight-photo', ['photo' => UploadedFile::fake()->image('huge.jpg')->size(6000)])->assertUnprocessable()->assertJsonValidationErrors('photo');

        $url = $this->postJson('/api/admin/site/highlight-photo', ['photo' => UploadedFile::fake()->image('forum.jpg', 1200, 800)])->assertOk()->json('photo');
        $this->assertMatchesRegularExpression('#^/site-highlight/[A-Za-z0-9]{40}\.jpg$#', $url);
        $this->get($url)->assertNotFound();

        $highlight = ['date' => '2025-06-14', 'photo' => $url, 'title' => ['fr' => 'Forum', 'ar' => 'منتدى', 'en' => 'Forum']];
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$highlight]]))->assertOk()->assertJsonPath('highlights.0.photo', $url);
        $this->getJson('/api/public/site')->assertJsonPath('profile.highlights.0.photo', $url);
        $this->get($url)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_replacing_or_removing_a_highlight_photo_deletes_the_old_file(): void
    {
        Storage::fake('local');
        $this->actingAs($this->admin());
        $first = $this->postJson('/api/admin/site/highlight-photo', ['photo' => UploadedFile::fake()->image('a.png')])->json('photo');
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [['date' => null, 'photo' => $first, 'title' => ['fr' => 'A', 'ar' => 'أ', 'en' => 'A']]]]))->assertOk();
        $second = $this->postJson('/api/admin/site/highlight-photo', ['photo' => UploadedFile::fake()->image('b.webp')])->json('photo');
        $this->assertCount(2, Storage::disk('local')->files('site/highlights'));

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [['date' => null, 'photo' => $second, 'title' => ['fr' => 'A', 'ar' => 'أ', 'en' => 'A']]]]))->assertOk();
        $this->assertCount(1, Storage::disk('local')->files('site/highlights'));
        $this->get($first)->assertNotFound();
        $this->get($second)->assertOk();

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('A')]]))->assertOk()->assertJsonPath('highlights.0.photo', null);
        $this->assertCount(0, Storage::disk('local')->files('site/highlights'));
    }

    public function test_a_highlight_cannot_point_at_a_photo_that_was_not_uploaded(): void
    {
        Storage::fake('local');
        $this->actingAs($this->admin());
        foreach (['/site-highlight/'.str_repeat('a', 40).'.jpg', '../../.env', 'https://example.com/x.jpg'] as $photo) {
            $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [['date' => null, 'photo' => $photo, 'title' => ['fr' => 'A', 'ar' => 'أ', 'en' => 'A']]]]))
                ->assertUnprocessable()->assertJsonValidationErrors('highlights.0.photo');
        }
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
        $this->get('/about')->assertOk();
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

        }
        $this->assertDatabaseCount('site_contents', 0);
    }

    public function test_team_portraits_stay_private_until_published_and_cannot_cross_content_boundaries(): void
    {
        Storage::fake('local');
        $admin = $this->admin();
        $data = $this->payload(['kind' => 'team']);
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

    public function test_fixed_pages_work_without_seeding_and_legacy_cms_entries_are_not_exposed(): void
    {
        $this->assertDatabaseCount('site_contents', 0);
        $this->get('/programs/missing')->assertNotFound();
        $this->seed(SiteContentSeeder::class);
        $this->seed(SiteContentSeeder::class);
        $this->assertDatabaseCount('site_contents', 5);
        $this->get('/programs/leadership')->assertOk();
        $this->get('/albums/rencontres-du-club')->assertOk();
        DB::table('site_contents')->whereIn('kind', ['program', 'album'])->delete();
        $legacy = DB::table('site_contents')->insertGetId(['kind' => 'page', 'slug' => 'about', 'published' => true, 'position' => 0, 'translations' => json_encode($this->payload()['translations'])]);
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents')->assertJsonMissingPath('contact');
        $this->actingAs($this->admin())->getJson('/api/admin/site')->assertJsonCount(0, 'contents');
        $this->patchJson('/api/admin/site/content/'.$legacy, $this->payload())->assertNotFound();
        $this->deleteJson('/api/admin/site/content/'.$legacy)->assertNotFound();
        $this->post('/api/admin/site/content/'.$legacy.'/photos', [], ['Accept' => 'application/json'])->assertNotFound();
        $this->postJson('/api/admin/site/content', $this->payload(['kind' => 'page']))->assertUnprocessable()->assertJsonValidationErrors('kind');
        $this->patchJson('/api/admin/site/contact', [])->assertNotFound();
        $this->assertDatabaseHas('site_contents', ['id' => $legacy, 'kind' => 'page']);
    }

    public function test_a_team_member_can_show_an_email_and_a_phone_on_the_public_site(): void
    {
        $this->actingAs($this->admin());
        $member = $this->payload(['published' => true, 'contact_email' => 'sara@example.com', 'contact_phone' => '+212 6 12 34 56 78']);
        $id = $this->postJson('/api/admin/site/content', $member)->assertCreated()->json('id');

        $record = collect($this->getJson('/api/public/site')->json('contents'))->firstWhere('id', $id);
        $this->assertSame('sara@example.com', $record['contact_email']);
        $this->assertSame('+212 6 12 34 56 78', $record['contact_phone']);

        $this->patchJson("/api/admin/site/content/{$id}", [...$member, 'contact_email' => null, 'contact_phone' => null])->assertOk();
        $record = collect($this->getJson('/api/public/site')->json('contents'))->firstWhere('id', $id);
        $this->assertNull($record['contact_email']);
        $this->assertNull($record['contact_phone']);
    }

    public function test_team_contact_details_must_be_a_valid_email_and_phone_and_belong_to_team_members(): void
    {
        $this->actingAs($this->admin());
        $this->postJson('/api/admin/site/content', $this->payload(['contact_email' => 'not-an-email']))->assertUnprocessable()->assertJsonValidationErrors('contact_email');
        $this->postJson('/api/admin/site/content', $this->payload(['contact_phone' => 'call me']))->assertUnprocessable()->assertJsonValidationErrors('contact_phone');

        $tooLongEmail = str_repeat('a', 60).'@'.str_repeat('b', 60).'.'.str_repeat('c', 25).'.com';
        $this->assertSame(151, strlen($tooLongEmail));
        $this->postJson('/api/admin/site/content', $this->payload(['contact_email' => $tooLongEmail]))->assertUnprocessable()->assertJsonValidationErrors('contact_email');
        $this->postJson('/api/admin/site/content', $this->payload(['contact_email' => 'a?bcc=x%40evil.com&body=z@example.com']))->assertUnprocessable()->assertJsonValidationErrors('contact_email');
        $this->postJson('/api/admin/site/content', $this->payload(['contact_email' => '"a?b"@example.com']))->assertUnprocessable()->assertJsonValidationErrors('contact_email');
        $this->postJson('/api/admin/site/content', $this->payload(['contact_phone' => '1234567890123456789']))->assertUnprocessable()->assertJsonValidationErrors('contact_phone');
        $this->postJson('/api/admin/site/content', $this->payload(['contact_phone' => '12345']))->assertUnprocessable()->assertJsonValidationErrors('contact_phone');

        $program = $this->payload(['kind' => 'program', 'slug' => null, 'contact_email' => 'x@example.com', 'contact_phone' => '+212 6 12 34 56 78']);
        $id = $this->postJson('/api/admin/site/content', $program)->assertCreated()->json('id');
        $this->assertNull(DB::table('site_contents')->where('id', $id)->value('contact_email'));
        $this->assertNull(DB::table('site_contents')->where('id', $id)->value('contact_phone'));
    }

    public function test_the_contact_details_of_a_draft_team_member_stay_out_of_the_public_site(): void
    {
        $this->actingAs($this->admin());
        $this->postJson('/api/admin/site/content', $this->payload(['published' => false, 'contact_email' => 'secret@example.com', 'contact_phone' => '+212 6 99 88 77 66']))->assertCreated();

        $body = $this->getJson('/api/public/site')->assertOk()->assertJsonCount(0, 'contents')->getContent();
        $this->assertStringNotContainsString('secret@example.com', $body);
        $this->assertStringNotContainsString('99 88 77 66', $body);
    }

    public function test_invalid_team_portraits_are_rejected(): void
    {
        Storage::fake('local');
        $id = $this->actingAs($this->admin())->postJson('/api/admin/site/content', $this->payload())->json('id');
        $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => UploadedFile::fake()->create('script.svg', 1, 'image/svg+xml'), 'captions' => ['fr' => 'A', 'ar' => 'B', 'en' => 'C'], 'cover' => '1'], ['Accept' => 'application/json'])->assertUnprocessable();
        $this->assertDatabaseCount('site_photos', 0);
    }

    public function test_events_without_a_date_are_public_and_listed_last(): void
    {
        $soon = ClubEvent::create(['title' => 'Summer trip', 'description' => 'Details soon']);
        $dated = ClubEvent::create(['title' => 'Workshop', 'description' => 'Learn together', 'starts_at' => now()->addDay()]);

        $this->getJson('/api/public/site')->assertOk()->assertJsonPath('contents.0.event_id', $dated->id)->assertJsonPath('contents.1.event_id', $soon->id)->assertJsonPath('contents.1.starts_at', null);
        $this->get('/activities/event-'.$soon->id)->assertOk();
    }

    public function test_open_events_are_public_with_or_without_a_limit_and_invitation_only_events_are_not(): void
    {
        $open = ClubEvent::create(['title' => 'Ideas worth sharing', 'description' => 'Everyone is welcome.', 'starts_at' => now()->addDay()]);
        $limited = ClubEvent::create(['title' => 'Limited', 'description' => 'Open but with a limit', 'starts_at' => now()->addDay()->addHour(), 'capacity' => 10]);
        $private = ClubEvent::create(['title' => 'Invited only', 'description' => 'Private', 'starts_at' => now()->addDay()]);
        $private->recipients()->attach(User::factory()->create());
        $this->getJson('/api/public/site')
            ->assertJsonCount(2, 'contents')
            ->assertJsonPath('contents.0.event_id', $open->id)
            ->assertJsonPath('contents.0.places_left', null)
            ->assertJsonPath('contents.1.event_id', $limited->id)
            ->assertJsonPath('contents.1.capacity', 10)
            ->assertJsonPath('contents.1.places_left', 10)
            ->assertJsonMissingPath('contents.0.recipients');
        $this->get('/activities/event-'.$limited->id)->assertOk();
        $this->get('/activities/event-'.$private->id)->assertNotFound();

        $limited->bookings()->attach(User::factory()->count(3)->create()->pluck('id'));
        $this->getJson('/api/public/site')->assertJsonPath('contents.1.places_left', 7);

        $open->recipients()->attach(User::factory()->create());
        $this->getJson('/api/public/site')->assertJsonCount(1, 'contents');
        $this->get('/activities/event-'.$open->id)->assertNotFound();
    }

    private function profilePayload(array $attributes = []): array
    {
        return ['city' => ['fr' => ' Tanger ', 'ar' => 'طنجة', 'en' => ''], 'founded_year' => 2019, 'members_count' => 120, 'highlights' => [['date' => '2025-06-14', 'title' => ['fr' => 'Forum des idées', 'ar' => 'منتدى الأفكار', 'en' => 'Ideas forum'], 'summary' => ['fr' => 'Douze projets présentés.']]], ...$attributes];
    }

    /**
     * @return array{date: ?string, title: array{fr: string, ar: string, en: string}}
     */
    private function highlight(string $name, ?string $date = null): array
    {
        return ['date' => $date, 'title' => ['fr' => $name.' FR', 'ar' => $name.' AR', 'en' => $name.' EN']];
    }

    public function test_highlights_reach_the_public_feed_in_the_order_the_admin_chose(): void
    {
        $this->actingAs($this->admin());
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('Forum', '2025-06-14'), $this->highlight('Voyage', '2025-09-02'), $this->highlight('Atelier', '2025-01-20')]]))->assertOk();

        $titles = $this->getJson('/api/public/site')->assertOk()->json('profile.highlights.*.title.en');
        $this->assertSame(['Forum EN', 'Voyage EN', 'Atelier EN'], $titles);
        $this->getJson('/api/public/site')->assertJsonPath('profile.highlights.1.date', '2025-09-02');
    }

    public function test_reordering_and_removing_highlights_replaces_the_whole_list(): void
    {
        $this->actingAs($this->admin());
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('A'), $this->highlight('B'), $this->highlight('C')]]))->assertOk();
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('C'), $this->highlight('A')]]))->assertOk();

        $titles = $this->getJson('/api/public/site')->json('profile.highlights.*.title.fr');
        $this->assertSame(['C FR', 'A FR'], $titles);
        $this->assertNotContains('B FR', $titles);
    }

    public function test_a_highlight_without_a_date_or_summary_is_accepted_and_kept_as_is(): void
    {
        $this->actingAs($this->admin());
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('Sans date')]]))->assertOk();

        $this->getJson('/api/public/site')
            ->assertJsonPath('profile.highlights.0.date', null)
            ->assertJsonPath('profile.highlights.0.summary', ['fr' => null, 'ar' => null, 'en' => null])
            ->assertJsonPath('profile.highlights.0.title.ar', 'Sans date AR');
    }

    public function test_the_list_holds_six_highlights_and_a_seventh_leaves_the_saved_list_untouched(): void
    {
        $this->actingAs($this->admin());
        $six = array_map(fn (int $number): array => $this->highlight('Moment '.$number), range(1, 6));
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => $six]))->assertOk();
        $this->getJson('/api/public/site')->assertJsonCount(6, 'profile.highlights');

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [...$six, $this->highlight('Moment 7')]]))->assertUnprocessable()->assertJsonValidationErrors('highlights');
        $this->getJson('/api/public/site')->assertJsonCount(6, 'profile.highlights')->assertJsonPath('profile.highlights.5.title.en', 'Moment 6 EN');
    }

    public function test_only_an_admin_can_change_highlights_and_saving_them_keeps_the_other_club_facts(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->putJson('/api/admin/site/profile', $this->profilePayload([
            'address' => ['fr' => 'Maison des jeunes', 'ar' => '', 'en' => ''],
            'socials' => ['whatsapp' => '0612345678', 'instagram' => null, 'facebook' => null],
            'highlights' => [$this->highlight('Premier')],
        ]))->assertOk();

        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active']))
            ->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('Pirate')]]))
            ->assertForbidden();
        $this->getJson('/api/public/site')->assertJsonPath('profile.highlights.0.title.en', 'Premier EN');

        $this->actingAs($admin)->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [$this->highlight('Second')]]))->assertOk();
        $this->getJson('/api/public/site')
            ->assertJsonPath('profile.highlights.0.title.en', 'Second EN')
            ->assertJsonPath('profile.address.fr', 'Maison des jeunes')
            ->assertJsonPath('profile.socials.whatsapp', '212612345678');
    }

    public function test_public_feed_has_an_empty_club_profile_until_an_admin_fills_it(): void
    {
        $this->getJson('/api/public/site')->assertOk()->assertJsonPath('profile', ['city' => ['fr' => null, 'ar' => null, 'en' => null], 'address' => ['fr' => null, 'ar' => null, 'en' => null], 'map_url' => null, 'founded_year' => null, 'members_count' => null, 'highlights' => [], 'hero' => null, 'hero_mobile' => null, 'socials' => ['whatsapp' => '212788726159', 'instagram' => 'https://www.instagram.com/club_elite_des_jeunes', 'facebook' => 'https://www.facebook.com/share/1FtNRtS2kW/']]);
    }

    public function test_admin_saves_the_club_profile_and_the_public_feed_shows_it(): void
    {
        User::factory()->count(2)->create(['status' => 'active']);
        User::factory()->create(['status' => 'active', 'banned_at' => now()]);
        $admin = $this->admin();

        $this->actingAs($admin)->putJson('/api/admin/site/profile', $this->profilePayload())->assertOk()->assertJsonPath('city.fr', 'Tanger')->assertJsonPath('city.en', null);

        $this->getJson('/api/admin/site')->assertJsonPath('profile.members_count', 120)->assertJsonPath('active_members', 3);
        $this->getJson('/api/public/site')
            ->assertJsonPath('profile.city.ar', 'طنجة')
            ->assertJsonPath('profile.founded_year', 2019)
            ->assertJsonPath('profile.highlights.0.title.en', 'Ideas forum')
            ->assertJsonPath('profile.highlights.0.summary', ['fr' => 'Douze projets présentés.', 'ar' => null, 'en' => null]);

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['founded_year' => null, 'highlights' => []]))->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('profile.founded_year', null)->assertJsonCount(0, 'profile.highlights');
        $this->assertDatabaseCount('site_settings', 1);
    }

    public function test_admin_sets_the_club_address_and_map_link_shown_on_the_contact_page(): void
    {
        $this->actingAs($this->admin());
        $map = 'https://www.google.com/maps/place/Dakhla/@23.68,-15.95,12z?entry=ttu';

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['address' => ['fr' => ' Maison des jeunes, Dakhla ', 'ar' => '', 'en' => 'Youth house, Dakhla'], 'map_url' => $map]))->assertOk();
        $this->getJson('/api/public/site')
            ->assertJsonPath('profile.address', ['fr' => 'Maison des jeunes, Dakhla', 'ar' => null, 'en' => 'Youth house, Dakhla'])
            ->assertJsonPath('profile.map_url', $map);

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['map_url' => 'https://evil.example/maps']))->assertJsonValidationErrors('map_url');
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['map_url' => 'http://www.google.com/maps']))->assertJsonValidationErrors('map_url');

        $this->putJson('/api/admin/site/profile', $this->profilePayload())->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('profile.address.fr', 'Maison des jeunes, Dakhla')->assertJsonPath('profile.map_url', $map);

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['address' => ['fr' => '', 'ar' => '', 'en' => ''], 'map_url' => null]))->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('profile.address', ['fr' => null, 'ar' => null, 'en' => null])->assertJsonPath('profile.map_url', null);
    }

    public function test_admin_edits_the_club_social_links_which_are_normalised_and_can_be_removed(): void
    {
        $this->actingAs($this->admin());

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['socials' => ['whatsapp' => '07 88 72 61 59', 'instagram' => 'https://www.instagram.com/club_elite_des_jeunes?hvrq=MXFzc3ZmNHNobTUzMA==', 'facebook' => '']]))->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('profile.socials', ['whatsapp' => '212788726159', 'instagram' => 'https://www.instagram.com/club_elite_des_jeunes', 'facebook' => null]);

        $this->putJson('/api/admin/site/profile', $this->profilePayload())->assertOk();
        $this->getJson('/api/public/site')->assertJsonPath('profile.socials.instagram', 'https://www.instagram.com/club_elite_des_jeunes');
    }

    public function test_club_social_links_must_point_to_the_right_site(): void
    {
        $this->actingAs($this->admin());

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['socials' => ['whatsapp' => 'call me', 'instagram' => 'https://evil.example/instagram.com', 'facebook' => 'http://www.facebook.com/club']]))
            ->assertJsonValidationErrors(['socials.whatsapp', 'socials.instagram', 'socials.facebook']);
        $this->assertDatabaseCount('site_settings', 0);
    }

    public function test_club_profile_rejects_future_facts_and_incomplete_highlights(): void
    {
        $this->actingAs($this->admin());
        $nextYear = now()->year + 1;

        $this->putJson('/api/admin/site/profile', $this->profilePayload(['founded_year' => $nextYear]))->assertJsonValidationErrors(['founded_year' => 'must not be greater than '.now()->year]);
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [['date' => now()->addDay()->toDateString(), 'title' => ['fr' => 'A', 'ar' => 'B', 'en' => 'C']]]]))->assertJsonValidationErrors('highlights.0.date');
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => [['title' => ['fr' => 'Seulement en français']]]]))->assertJsonValidationErrors(['highlights.0.title.ar', 'highlights.0.title.en']);
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['highlights' => array_fill(0, 7, ['title' => ['fr' => 'A', 'ar' => 'B', 'en' => 'C']])]))->assertJsonValidationErrors('highlights');
        $this->putJson('/api/admin/site/profile', $this->profilePayload(['members_count' => -1]))->assertJsonValidationErrors('members_count');
        $this->assertDatabaseCount('site_settings', 0);
    }

    public function test_public_pages_carry_search_and_sharing_metadata_before_the_app_starts(): void
    {
        $this->get('/about?lang=en')
            ->assertSee('<link rel="canonical" href="'.url('/about').'?lang=en">', false)
            ->assertSee('hreflang="ar"', false)
            ->assertSee('property="og:title"', false)
            ->assertSee('"@type":"Organization"', false);
        $this->get('/programs?lang=fr')->assertSee('<title>Nos programmes · Club Élite des Jeunes</title>', false);
        $this->get('/albums?lang=en')->assertSee('content="Photos taken during the club’s meetings and events."', false);
        $this->get('/?lang=en')->assertSee('<link rel="canonical" href="'.rtrim(url('/'), '/').'/?lang=en">', false);
        $this->get('/?lang=fr')
            ->assertSee('property="og:image" content="'.url('/images/club/og-share.jpg').'"', false)
            ->assertSee('property="og:image:width" content="1200"', false)
            ->assertSee('name="twitter:image"', false);
    }

    public function test_a_dated_activity_describes_itself_as_a_schema_event(): void
    {
        $event = ClubEvent::create(['title' => 'Workshop', 'description' => 'Learn together', 'location' => 'Club room', 'starts_at' => now()->addDays(2)]);

        $this->get('/activities/event-'.$event->id)
            ->assertOk()
            ->assertSee('<title>Workshop · Club Élite des Jeunes</title>', false)
            ->assertSee('"@type":"Event"', false)
            ->assertSee('"name":"Club room"', false);
    }

    public function test_a_dated_activity_is_served_as_a_calendar_file_for_phones(): void
    {
        $event = ClubEvent::create(['title' => 'Atelier, prise de parole', 'description' => 'Apprendre à structurer un message et à oser prendre la parole devant un groupe, avec des exercices pratiques.', 'location' => 'Maison des jeunes', 'starts_at' => now()->addDays(3)->setTime(16, 0)]);
        $start = $event->fresh()->starts_at->copy()->utc();
        $undated = ClubEvent::create(['title' => 'Summer trip', 'description' => 'Details soon']);
        $private = ClubEvent::create(['title' => 'Invited only', 'description' => 'Private', 'starts_at' => now()->addDay()]);
        $private->recipients()->attach(User::factory()->create());

        $response = $this->get('/activities/event-'.$event->id.'.ics?lang=fr')
            ->assertOk()
            ->assertHeader('Content-Type', 'text/calendar; charset=utf-8')
            ->assertHeader('Content-Disposition', 'inline; filename="event-'.$event->id.'.ics"');
        $body = $response->getContent();
        $this->assertStringStartsWith("BEGIN:VCALENDAR\r\n", $body);
        $this->assertStringContainsString('DTSTART:'.$start->format('Ymd\THis\Z')."\r\n", $body);
        $this->assertStringContainsString('DTEND:'.$start->copy()->addHours(2)->format('Ymd\THis\Z')."\r\n", $body);
        $this->assertStringContainsString('SUMMARY:Atelier\\, prise de parole', $body);
        $this->assertStringContainsString('LOCATION:Maison des jeunes', $body);
        foreach (explode("\r\n", $body) as $line) {
            $this->assertLessThanOrEqual(75, strlen($line));
        }

        $this->get('/activities/event-'.$undated->id.'.ics')->assertNotFound();
        $this->get('/activities/event-'.$private->id.'.ics')->assertNotFound();
        $this->get('/activities/unknown.ics')->assertNotFound();
    }

    public function test_sitemap_lists_every_public_address_and_robots_points_to_it(): void
    {
        $event = ClubEvent::create(['title' => 'Workshop', 'description' => 'Learn together', 'starts_at' => now()->addDay()]);
        $private = ClubEvent::create(['title' => 'Invited only', 'description' => 'Private', 'capacity' => 10]);
        $private->recipients()->attach(User::factory()->create());

        $this->get('/sitemap.xml')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/xml')
            ->assertSee(url('/about'), false)
            ->assertSee(url('/activities/event-'.$event->id), false)
            ->assertDontSee('/activities/event-'.($event->id + 1), false);
        $this->get('/robots.txt')->assertOk()->assertSee('Sitemap: '.url('/sitemap.xml'), false)->assertSee('Disallow: /space', false);
    }

    public function test_only_admins_can_change_the_club_profile(): void
    {
        $this->putJson('/api/admin/site/profile', $this->profilePayload())->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'staff', 'status' => 'active']))->putJson('/api/admin/site/profile', $this->profilePayload())->assertForbidden();
        $this->assertDatabaseCount('site_settings', 0);
    }
}
