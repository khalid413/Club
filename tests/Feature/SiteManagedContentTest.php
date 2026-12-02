<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SiteManagedContentTest extends TestCase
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
    private function payload(string $kind, array $attributes = []): array
    {
        $texts = fn (string $title): array => ['title' => $title, 'summary' => 'Summary of '.$title, 'body' => 'Body of '.$title];

        return ['kind' => $kind, 'published' => true, 'position' => 0, 'translations' => ['fr' => $texts('Titre français'), 'ar' => $texts('عنوان عربي'), 'en' => $texts('English title')], ...$attributes];
    }

    private function photo(string $name = 'photo.jpg'): UploadedFile
    {
        return UploadedFile::fake()->image($name, 640, 480);
    }

    public function test_an_admin_creates_a_programme_with_a_headline_a_paragraph_and_one_picture(): void
    {
        Storage::fake('local');
        $this->actingAs($this->admin());

        $created = $this->postJson('/api/admin/site/content', $this->payload('program'))->assertCreated()->assertJsonPath('slug', 'titre-francais');
        $id = $created->json('id');
        $this->getJson('/api/public/site')
            ->assertJsonPath('contents.0.kind', 'program')
            ->assertJsonPath('contents.0.translations.en.summary', 'Summary of English title')
            ->assertJsonPath('contents.0.translations.ar.body', 'Body of عنوان عربي');
        $this->get('/programs/titre-francais')->assertOk();

        $first = $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => $this->photo(), 'cover' => true], ['Accept' => 'application/json'])->assertCreated()->json('id');
        $second = $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => $this->photo('second.jpg'), 'cover' => true], ['Accept' => 'application/json'])->assertCreated()->json('id');

        $this->assertDatabaseCount('site_photos', 1);
        $this->assertDatabaseMissing('site_photos', ['id' => $first]);
        $this->assertDatabaseHas('site_contents', ['id' => $id, 'cover' => '/site-media/'.$second]);
        $this->assertCount(1, Storage::disk('local')->allFiles('site'));

        $this->postJson('/api/admin/site/content', $this->payload('program', ['translations' => [...$this->payload('program')['translations'], 'ar' => ['title' => 'عنوان', 'summary' => 'ملخص', 'body' => '']]]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('translations.ar.body');
        $headline = str_repeat('x', 221);
        $this->postJson('/api/admin/site/content', $this->payload('program', ['translations' => ['fr' => ['title' => 'T', 'summary' => $headline, 'body' => 'b'], 'ar' => ['title' => 'T', 'summary' => 's', 'body' => 'b'], 'en' => ['title' => 'T', 'summary' => 's', 'body' => 'b']]]))
            ->assertJsonValidationErrors('translations.fr.summary');
    }

    public function test_programme_addresses_are_readable_unique_and_never_change(): void
    {
        $this->actingAs($this->admin());

        $this->postJson('/api/admin/site/content', $this->payload('program'))->assertJsonPath('slug', 'titre-francais');
        $second = $this->postJson('/api/admin/site/content', $this->payload('program'))->assertJsonPath('slug', 'titre-francais-2')->json('id');
        $this->patchJson('/api/admin/site/content/'.$second, $this->payload('program', ['translations' => [...$this->payload('program')['translations'], 'fr' => ['title' => 'Nouveau titre', 'summary' => 's', 'body' => 'b']]]))->assertOk()->assertJsonPath('slug', 'titre-francais-2');
        $this->patchJson('/api/admin/site/content/'.$second, $this->payload('program', ['slug' => 'another']))->assertUnprocessable();
    }

    public function test_an_album_holds_many_photos_with_optional_captions_and_a_chosen_cover(): void
    {
        Storage::fake('local');
        $this->actingAs($this->admin());
        $id = $this->postJson('/api/admin/site/content', $this->payload('album', ['translations' => ['fr' => ['title' => 'Album', 'summary' => 'Un album', 'body' => ''], 'ar' => ['title' => 'ألبوم', 'summary' => 'ألبوم', 'body' => ''], 'en' => ['title' => 'Album', 'summary' => 'An album', 'body' => '']]]))->assertCreated()->json('id');

        $first = $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => $this->photo(), 'cover' => false], ['Accept' => 'application/json'])->assertCreated()->json('id');
        $second = $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => $this->photo('b.jpg'), 'cover' => false, 'captions' => ['fr' => 'Légende', 'ar' => '', 'en' => 'Caption']], ['Accept' => 'application/json'])->assertCreated()->json('id');

        $this->assertDatabaseCount('site_photos', 2);
        $this->assertDatabaseHas('site_contents', ['id' => $id, 'cover' => '/site-media/'.$first]);
        $this->patchJson('/api/admin/site/content/'.$id.'/photos/'.$second, ['cover' => true, 'captions' => ['ar' => 'تعليق']])->assertOk();
        $this->assertDatabaseHas('site_contents', ['id' => $id, 'cover' => '/site-media/'.$second]);
        $this->getJson('/api/public/site')
            ->assertJsonCount(2, 'contents.0.photos')
            ->assertJsonPath('contents.0.photos.1.captions', ['fr' => 'Légende', 'ar' => 'تعليق', 'en' => 'Caption']);

        $this->deleteJson('/api/admin/site/content/'.$id.'/photos/'.$second)->assertOk();
        $this->assertDatabaseHas('site_contents', ['id' => $id, 'cover' => null]);
        $this->assertDatabaseCount('site_photos', 1);
    }

    public function test_album_and_news_photos_are_private_until_published(): void
    {
        Storage::fake('local');
        $admin = $this->admin();
        $id = $this->actingAs($admin)->postJson('/api/admin/site/content', $this->payload('news', ['published' => false]))->assertCreated()->json('id');
        $photo = $this->post('/api/admin/site/content/'.$id.'/photos', ['photo' => $this->photo(), 'cover' => true], ['Accept' => 'application/json'])->json('id');

        $this->get('/site-media/'.$photo)->assertOk();
        auth()->logout();
        $this->get('/site-media/'.$photo)->assertNotFound();
        $this->actingAs($admin)->patchJson('/api/admin/site/content/'.$id, $this->payload('news'))->assertOk();
        auth()->logout();
        $this->get('/site-media/'.$photo)->assertOk();
    }

    public function test_news_needs_an_article_text_in_every_language_to_be_published(): void
    {
        $this->actingAs($this->admin());
        $draft = $this->payload('news', ['published' => true, 'translations' => ['fr' => ['title' => 'T', 'summary' => 's', 'body' => 'b'], 'ar' => ['title' => 'T', 'summary' => 's', 'body' => 'b'], 'en' => ['title' => 'T', 'summary' => 's', 'body' => '']]]);

        $this->postJson('/api/admin/site/content', $draft)->assertJsonValidationErrors('translations.en.body');
        $this->postJson('/api/admin/site/content', [...$draft, 'published' => false])->assertCreated();
        $this->getJson('/api/public/site')->assertJsonCount(0, 'contents');
        $this->get('/news/t')->assertNotFound();
    }

    public function test_guests_comment_on_a_news_article_and_the_admin_answers_publicly(): void
    {
        $admin = $this->admin();
        $article = $this->actingAs($admin)->postJson('/api/admin/site/content', $this->payload('news'))->assertCreated();
        $slug = $article->json('slug');
        $id = $article->json('id');
        auth()->logout();

        $this->getJson('/api/public/news/'.$slug.'/comments')->assertOk()->assertJsonCount(0, 'comments');
        $this->postJson('/api/public/news/'.$slug.'/comments', ['message' => 'Bravo !'])->assertUnauthorized();
        $member = User::factory()->create(['role' => 'member', 'status' => 'active', 'name' => '  Sara   Benali ']);
        $comment = $this->actingAs($member)->postJson('/api/public/news/'.$slug.'/comments', ['message' => ' Bravo pour cette initiative ! '])->assertCreated()->assertJsonPath('comment.name', 'Sara Benali')->json('comment.id');
        $this->assertDatabaseHas('site_comments', ['id' => $comment, 'user_id' => $member->id]);
        auth()->logout();
        $this->getJson('/api/public/news/'.$slug.'/comments')->assertJsonPath('comments.0.message', 'Bravo pour cette initiative !')->assertJsonPath('comments.0.reply', null)->assertJsonMissingPath('comments.0.visible');

        $this->actingAs($admin)->getJson('/api/admin/site')->assertJsonPath('contents.0.comments_total', 1)->assertJsonPath('contents.0.comments_unanswered', 1);
        $this->patchJson('/api/admin/site/comments/'.$comment, ['reply' => 'Merci Sara !'])->assertOk()->assertJsonPath('comment.reply', 'Merci Sara !');
        $this->getJson('/api/admin/site')->assertJsonPath('contents.0.comments_unanswered', 0);
        auth()->logout();
        $this->getJson('/api/public/news/'.$slug.'/comments')->assertJsonPath('comments.0.reply', 'Merci Sara !');

        $this->actingAs($admin)->patchJson('/api/admin/site/comments/'.$comment, ['visible' => false])->assertOk();
        $this->getJson('/api/admin/site/content/'.$id.'/comments')->assertJsonCount(1, 'comments')->assertJsonPath('comments.0.visible', false);
        auth()->logout();
        $this->getJson('/api/public/news/'.$slug.'/comments')->assertJsonCount(0, 'comments');

        $this->actingAs($admin)->deleteJson('/api/admin/site/comments/'.$comment)->assertOk();
        $this->assertDatabaseCount('site_comments', 0);
    }

    public function test_only_active_members_can_comment_and_messages_are_validated(): void
    {
        $slug = $this->actingAs($this->admin())->postJson('/api/admin/site/content', $this->payload('news'))->json('slug');
        auth()->logout();
        $address = '/api/public/news/'.$slug.'/comments';

        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'pending']))->postJson($address, ['message' => 'Hello there'])->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active', 'banned_at' => now()]))->postJson($address, ['message' => 'Hello there'])->assertForbidden();
        $this->assertDatabaseCount('site_comments', 0);

        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active']));
        $this->postJson($address, ['message' => 'ok'])->assertJsonValidationErrors('message');
        $this->postJson($address, ['message' => str_repeat('a', 1501)])->assertJsonValidationErrors('message');
        $this->postJson($address, [])->assertJsonValidationErrors('message');
        $this->postJson('/api/public/news/missing/comments', ['message' => 'Hello there'])->assertNotFound();
        $this->assertDatabaseCount('site_comments', 0);
    }

    public function test_comments_are_rate_limited_and_only_open_on_published_news(): void
    {
        $admin = $this->admin();
        $slug = $this->actingAs($admin)->postJson('/api/admin/site/content', $this->payload('news'))->json('slug');
        $draft = $this->postJson('/api/admin/site/content', $this->payload('news', ['published' => false, 'translations' => ['fr' => ['title' => 'Brouillon', 'summary' => 's', 'body' => 'b'], 'ar' => ['title' => 'x', 'summary' => 's', 'body' => 'b'], 'en' => ['title' => 'x', 'summary' => 's', 'body' => 'b']]]))->json('slug');
        auth()->logout();
        $this->actingAs(User::factory()->create(['role' => 'member', 'status' => 'active']));

        $this->postJson('/api/public/news/'.$draft.'/comments', ['message' => 'Hello there'])->assertNotFound();
        $this->getJson('/api/public/news/'.$draft.'/comments')->assertNotFound();
        // Six comments are allowed a minute from one member, and the request above already counted as one.
        foreach (range(1, 5) as $number) {
            $this->postJson('/api/public/news/'.$slug.'/comments', ['message' => 'Comment '.$number])->assertCreated();
        }
        $this->postJson('/api/public/news/'.$slug.'/comments', ['message' => 'One more'])->assertStatus(429);
    }

    public function test_only_administrators_manage_content_photos_and_comments(): void
    {
        $slug = $this->actingAs($this->admin())->postJson('/api/admin/site/content', $this->payload('news'))->json();
        auth()->logout();

        $this->postJson('/api/admin/site/content', $this->payload('program'))->assertUnauthorized();
        $this->getJson('/api/admin/site/content/'.$slug['id'].'/comments')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'staff', 'status' => 'active']));
        $this->postJson('/api/admin/site/content', $this->payload('program'))->assertForbidden();
        $this->patchJson('/api/admin/site/comments/1', ['reply' => 'x'])->assertForbidden();
        $this->deleteJson('/api/admin/site/comments/1')->assertForbidden();
        $this->patchJson('/api/admin/site/content/'.$slug['id'].'/photos/1', ['cover' => true])->assertForbidden();
    }

    public function test_deleting_an_article_removes_its_photos_and_comments(): void
    {
        Storage::fake('local');
        $admin = $this->admin();
        $article = $this->actingAs($admin)->postJson('/api/admin/site/content', $this->payload('news'))->json();
        $this->post('/api/admin/site/content/'.$article['id'].'/photos', ['photo' => $this->photo(), 'cover' => true], ['Accept' => 'application/json'])->assertCreated();
        DB::table('site_comments')->insert(['content_id' => $article['id'], 'name' => 'Sara', 'message' => 'Hello', 'visible' => true, 'created_at' => now(), 'updated_at' => now()]);

        $this->deleteJson('/api/admin/site/content/'.$article['id'])->assertOk();

        $this->assertDatabaseCount('site_comments', 0);
        $this->assertDatabaseCount('site_photos', 0);
        $this->assertSame([], Storage::disk('local')->allFiles('site'));
    }
}
