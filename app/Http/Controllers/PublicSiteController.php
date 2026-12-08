<?php

namespace App\Http\Controllers;

use App\Models\ClubEvent;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PublicSiteController extends Controller
{
    /**
     * The kinds of content that administrators manage: team members, programmes, photo albums and news.
     */
    private const MANAGED_KINDS = ['team', 'program', 'album', 'news'];

    private function published(): Builder
    {
        return DB::table('site_contents')->whereIn('kind', self::MANAGED_KINDS)->where('published', true);
    }

    private function content(Builder $query): Collection
    {
        $records = $query->orderBy('position')->orderByDesc('id')->get();
        $photos = DB::table('site_photos')->whereIn('content_id', $records->pluck('id'))->orderBy('position')->orderBy('id')->get()->map(function (object $photo): object {
            $photo->captions = json_decode($photo->captions, true);
            $photo->url = str_starts_with($photo->path, 'reference/') ? '/images/club/'.basename($photo->path) : route('site.media', ['photo' => $photo->id], false);
            unset($photo->path);

            return $photo;
        })->groupBy('content_id');

        return $records->map(function (object $record) use ($photos): object {
            $record->translations = json_decode($record->translations, true);
            $record->published = (bool) $record->published;
            $record->starts_at = $record->starts_at ? Carbon::parse($record->starts_at, config('app.timezone'))->toIso8601String() : null;
            $record->photos = $photos->get($record->id, collect());

            return $record;
        });
    }

    private function publicContents(): Collection
    {
        $comments = DB::table('site_comments')->where('visible', true)->selectRaw('content_id, count(*) as total')->groupBy('content_id')->pluck('total', 'content_id');
        $contents = $this->content($this->published())->map(function (object $record) use ($comments): object {
            $record->comments_count = $record->kind === 'news' ? (int) ($comments[$record->id] ?? 0) : 0;

            return $record;
        });
        $albums = DB::table('site_contents')->where('kind', 'album')->where('published', true)->pluck('slug', 'id');
        $events = ClubEvent::doesntHave('recipients')->withCount('bookings')->with('photos', 'coordinators')->orderByRaw('starts_at IS NULL')->orderBy('starts_at')->get();
        foreach ($events as $event) {
            $translations = [];
            foreach (['fr', 'ar', 'en'] as $locale) {
                $texts = $event->localized($locale);
                $translations[$locale] = ['title' => $texts['title'], 'summary' => Str::limit($texts['description'], 240), 'body' => $texts['description']];
            }
            $contents->push((object) [
                'id' => 'event-'.$event->id,
                'kind' => 'activity',
                'slug' => 'event-'.$event->id,
                'event_id' => $event->id,
                'starts_at' => $event->starts_at?->toIso8601String(),
                'location' => $event->location,
                'cover' => $event->cover ? Storage::disk('public')->url($event->cover) : null,
                'capacity' => $event->capacity,
                'places_left' => $event->capacity ? max(0, $event->capacity - $event->bookings_count) : null,
                'album_slug' => $albums[$event->album_id] ?? null,
                'translations' => $translations,
                'photos' => $event->photos->map(fn ($photo): array => ['id' => 'event-photo-'.$photo->id, 'url' => Storage::disk('public')->url($photo->path), 'captions' => ['fr' => '', 'ar' => '', 'en' => '']])->all(),
                'coordinators' => $event->coordinators->map(fn ($coordinator): array => [
                    'id' => $coordinator->id,
                    'cover' => $coordinator->photo ? Storage::disk('public')->url($coordinator->photo) : null,
                    'contact_email' => $coordinator->email,
                    'contact_phone' => $coordinator->phone,
                    'translations' => collect(['fr', 'ar', 'en'])->mapWithKeys(function (string $locale) use ($coordinator): array {
                        $texts = $coordinator->localized($locale);

                        return [$locale => ['title' => $coordinator->name, 'summary' => $texts['role'], 'body' => $texts['description']]];
                    })->all(),
                ])->all(),
                'published' => true,
            ]);
        }

        return $contents;
    }

    /**
     * The club facts shown on the public website and edited by administrators.
     *
     * @return array{city: array{fr: ?string, ar: ?string, en: ?string}, address: array{fr: ?string, ar: ?string, en: ?string}, map_url: ?string, founded_year: ?int, members_count: ?int, highlights: list<array{date: ?string, title: array{fr: string, ar: string, en: string}, summary: array{fr: ?string, ar: ?string, en: ?string}}>}
     */
    private function profile(): array
    {
        $stored = DB::table('site_settings')->where('key', 'club_profile')->value('value');
        $profile = $stored ? json_decode($stored, true) : [];

        return [
            'city' => ['fr' => null, 'ar' => null, 'en' => null, ...($profile['city'] ?? [])],
            'address' => ['fr' => null, 'ar' => null, 'en' => null, ...($profile['address'] ?? [])],
            'map_url' => $profile['map_url'] ?? null,
            'founded_year' => $profile['founded_year'] ?? null,
            'members_count' => $profile['members_count'] ?? null,
            'highlights' => array_map(fn (array $highlight): array => [...$highlight, 'photo' => $this->highlightPhotoUrl($highlight['photo'] ?? null)], $profile['highlights'] ?? []),
            'hero' => $this->hero(),
            'hero_mobile' => $this->mobileHero(),
            'socials' => array_key_exists('socials', $profile)
                ? ['whatsapp' => null, 'instagram' => null, 'facebook' => null, ...$profile['socials']]
                : self::DEFAULT_SOCIALS,
        ];
    }

    /**
     * The background of the home hero, a short video or a photo chosen by an administrator.
     *
     * @return array{type: string, url: string}|null
     */
    private function hero(): ?array
    {
        return $this->heroSetting('hero', 'site.hero');
    }

    /**
     * The hero shown instead of the main one on phones, when an administrator uploaded one.
     *
     * @return array{type: string, url: string}|null
     */
    private function mobileHero(): ?array
    {
        return $this->heroSetting('hero_mobile', 'site.hero.mobile');
    }

    /**
     * @return array{type: string, url: string}|null
     */
    private function heroSetting(string $key, string $routeName): ?array
    {
        $stored = DB::table('site_settings')->where('key', $key)->value('value');
        $hero = $stored ? json_decode($stored, true) : null;
        if (! is_array($hero) || ! isset($hero['path'], $hero['type'])) {
            return null;
        }

        return ['type' => $hero['type'], 'url' => route($routeName, ['v' => $hero['version'] ?? 1], false)];
    }

    /**
     * Replaces the hero background with an uploaded MP4/WebM video (up to 25 MB) or a photo (up to 8 MB).
     *
     * @return array{type: string, url: string}|null
     */
    public function saveHero(Request $request): ?array
    {
        return $this->storeHero($request, 'hero', 'site.hero');
    }

    public function removeHero(): array
    {
        return $this->clearHero('hero');
    }

    /**
     * Replaces the phone version of the hero (a portrait photo or video).
     *
     * @return array{type: string, url: string}|null
     */
    public function saveMobileHero(Request $request): ?array
    {
        return $this->storeHero($request, 'hero_mobile', 'site.hero.mobile');
    }

    public function removeMobileHero(): array
    {
        return $this->clearHero('hero_mobile');
    }

    /**
     * @return array{type: string, url: string}|null
     */
    private function storeHero(Request $request, string $key, string $routeName): ?array
    {
        $data = $request->validate(['media' => 'required|file|mimes:mp4,webm,jpg,jpeg,png,webp|max:25600']);
        $file = $data['media'];
        $isVideo = str_starts_with((string) $file->getMimeType(), 'video/');
        if (! $isVideo && $file->getSize() > 8 * 1024 * 1024) {
            throw ValidationException::withMessages(['media' => 'A photo must be 8 MB or smaller.']);
        }
        $previous = DB::table('site_settings')->where('key', $key)->value('value');
        $path = $file->store('site/hero', 'local');
        DB::table('site_settings')->updateOrInsert(['key' => $key], ['value' => json_encode(['type' => $isVideo ? 'video' : 'image', 'path' => $path, 'version' => time()])]);
        $this->deleteHeroFile($previous);

        return $this->heroSetting($key, $routeName);
    }

    private function clearHero(string $key): array
    {
        $previous = DB::table('site_settings')->where('key', $key)->value('value');
        DB::table('site_settings')->where('key', $key)->delete();
        $this->deleteHeroFile($previous);

        return ['ok' => true];
    }

    private function deleteHeroFile(?string $stored): void
    {
        $old = $stored ? (json_decode($stored, true)['path'] ?? null) : null;
        if (is_string($old) && str_starts_with($old, 'site/hero/')) {
            Storage::disk('local')->delete($old);
        }
    }

    /**
     * Streams the hero background; the address carries a version, so browsers can keep it for a day.
     */
    public function heroMedia(): BinaryFileResponse
    {
        return $this->streamHero('hero');
    }

    public function mobileHeroMedia(): BinaryFileResponse
    {
        return $this->streamHero('hero_mobile');
    }

    private function streamHero(string $key): BinaryFileResponse
    {
        $stored = DB::table('site_settings')->where('key', $key)->value('value');
        $path = $stored ? (json_decode($stored, true)['path'] ?? null) : null;
        abort_unless(is_string($path) && Storage::disk('local')->exists($path), 404);

        return response()->file(Storage::disk('local')->path($path), ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'public, max-age=86400']);
    }

    /**
     * The club's own accounts, used until an administrator edits them.
     */
    private const DEFAULT_SOCIALS = [
        'whatsapp' => '212788726159',
        'instagram' => 'https://www.instagram.com/club_elite_des_jeunes',
        'facebook' => 'https://www.facebook.com/share/1FtNRtS2kW/',
    ];

    /**
     * Requires an https link on one of the given sites, for example instagram.com.
     *
     * @param  array<int, string>  $hosts
     */
    private function linkOn(array $hosts): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) use ($hosts): void {
            $host = strtolower((string) parse_url((string) $value, PHP_URL_HOST));
            $allowed = collect($hosts)->contains(fn (string $site): bool => $host === $site || str_ends_with($host, '.'.$site));
            if (! $allowed) {
                $fail('The :attribute must be a link to '.$hosts[0].'.');
            }
        };
    }

    /**
     * Keeps WhatsApp numbers in international form: 0788726159 becomes 212788726159.
     */
    private function whatsappNumber(?string $number): ?string
    {
        $digits = preg_replace('/\D/', '', (string) $number);
        if ($digits === '') {
            return null;
        }

        return strlen($digits) === 10 && str_starts_with($digits, '0') ? '212'.substr($digits, 1) : $digits;
    }

    /**
     * Drops tracking parameters such as ?hvrq=… from a profile link.
     */
    private function cleanLink(?string $link): ?string
    {
        if (! filled($link)) {
            return null;
        }
        $parts = parse_url(trim($link));

        return $parts['scheme'].'://'.$parts['host'].($parts['path'] ?? '');
    }

    public function index(Request $request): array
    {
        return ['contents' => $this->publicContents(), 'profile' => $this->profile(), 'has_space' => $request->user()?->status === 'active'];
    }

    /**
     * @return array{city: array<string, ?string>, founded_year: ?int, members_count: ?int, highlights: list<array<string, mixed>>}
     */
    public function saveProfile(Request $request): array
    {
        $rules = [
            'city' => 'present|array:fr,ar,en',
            'address' => 'sometimes|array:fr,ar,en',
            'map_url' => ['sometimes', 'nullable', 'url:https', 'max:500', $this->linkOn(['google.com', 'goo.gl', 'openstreetmap.org', 'apple.com'])],
            'founded_year' => 'nullable|integer|min:1900|max:'.now()->year,
            'members_count' => 'nullable|integer|min:0|max:1000000',
            'highlights' => 'present|array|max:6',
            'highlights.*' => 'array:date,title,summary,photo',
            'highlights.*.photo' => ['nullable', 'string', function (string $attribute, mixed $value, \Closure $fail): void {
                if (! is_string($this->highlightPhotoName($value)) || ! Storage::disk('local')->exists(self::HIGHLIGHT_PHOTOS.'/'.$this->highlightPhotoName($value))) {
                    $fail('The photo was not uploaded here.');
                }
            }],
            'highlights.*.date' => 'nullable|date_format:Y-m-d|before_or_equal:today',
            'highlights.*.title' => 'required|array:fr,ar,en',
            'highlights.*.summary' => 'nullable|array:fr,ar,en',
            'socials' => 'sometimes|array:whatsapp,instagram,facebook',
            'socials.whatsapp' => ['nullable', 'string', 'regex:/^\+?[0-9 ]{8,18}$/'],
            'socials.instagram' => ['nullable', 'url:https', 'max:300', $this->linkOn(['instagram.com'])],
            'socials.facebook' => ['nullable', 'url:https', 'max:300', $this->linkOn(['facebook.com', 'fb.com', 'fb.me'])],
        ];
        foreach (['fr', 'ar', 'en'] as $locale) {
            $rules["city.$locale"] = 'nullable|string|max:120';
            $rules["address.$locale"] = 'nullable|string|max:200';
            $rules["highlights.*.title.$locale"] = 'required|string|max:160';
            $rules["highlights.*.summary.$locale"] = 'nullable|string|max:400';
        }
        $data = $request->validate($rules);
        $profile = [
            'city' => array_map(fn (?string $city): ?string => filled($city) ? trim($city) : null, ['fr' => null, 'ar' => null, 'en' => null, ...$data['city']]),
            'address' => array_key_exists('address', $data)
                ? array_map(fn (?string $address): ?string => filled($address) ? trim($address) : null, ['fr' => null, 'ar' => null, 'en' => null, ...$data['address']])
                : $this->profile()['address'],
            'map_url' => array_key_exists('map_url', $data) ? (filled($data['map_url']) ? trim($data['map_url']) : null) : $this->profile()['map_url'],
            'founded_year' => $data['founded_year'] ?? null,
            'members_count' => $data['members_count'] ?? null,
            'highlights' => array_map(fn (array $highlight): array => [
                'date' => $highlight['date'] ?? null,
                'title' => $highlight['title'],
                'summary' => ['fr' => null, 'ar' => null, 'en' => null, ...($highlight['summary'] ?? [])],
                'photo' => $this->highlightPhotoName($highlight['photo'] ?? null),
            ], $data['highlights']),
            'socials' => array_key_exists('socials', $data)
                ? [
                    'whatsapp' => $this->whatsappNumber($data['socials']['whatsapp'] ?? null),
                    'instagram' => $this->cleanLink($data['socials']['instagram'] ?? null),
                    'facebook' => $this->cleanLink($data['socials']['facebook'] ?? null),
                ]
                : $this->profile()['socials'],
        ];
        $before = array_filter(array_column(json_decode((string) DB::table('site_settings')->where('key', 'club_profile')->value('value'), true)['highlights'] ?? [], 'photo'));
        DB::table('site_settings')->updateOrInsert(['key' => 'club_profile'], ['value' => json_encode($profile, JSON_UNESCAPED_UNICODE)]);
        $this->deleteUnusedHighlightPhotos(array_filter(array_column($profile['highlights'], 'photo')), $before);

        return $this->profile();
    }

    private const HIGHLIGHT_PHOTOS = 'site/highlights';

    /**
     * The file name of a highlight photo, taken from its public address; null when it is not one of ours.
     */
    private function highlightPhotoName(mixed $value): ?string
    {
        if (is_string($value) && preg_match('#^(?:/site-highlight/)?([A-Za-z0-9]{40}\.(?:jpg|jpeg|png|webp))$#', $value, $found)) {
            return $found[1];
        }

        return null;
    }

    private function highlightPhotoUrl(?string $name): ?string
    {
        return $name ? route('site.highlight', ['name' => $name], false) : null;
    }

    /**
     * Deletes the photos the highlights no longer use, and uploads that were never saved for a day.
     *
     * @param  array<int, string>  $kept
     * @param  array<int, string>  $before
     */
    private function deleteUnusedHighlightPhotos(array $kept, array $before): void
    {
        $disk = Storage::disk('local');
        foreach ($disk->files(self::HIGHLIGHT_PHOTOS) as $file) {
            $name = basename($file);
            $unused = ! in_array($name, $kept, true);
            if ($unused && (in_array($name, $before, true) || $disk->lastModified($file) < now()->subDay()->getTimestamp())) {
                $disk->delete($file);
            }
        }
    }

    /**
     * Stores a photo for a highlight (JPG, PNG or WebP, up to 5 MB); it goes live when the highlights are saved.
     *
     * @return array{photo: string}
     */
    public function uploadHighlightPhoto(Request $request): array
    {
        $data = $request->validate(['photo' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120|dimensions:max_width=8000,max_height=8000']);
        $path = $data['photo']->store(self::HIGHLIGHT_PHOTOS, 'local');

        return ['photo' => $this->highlightPhotoUrl(basename($path))];
    }

    /**
     * Streams a highlight photo, but only one that the saved highlights use.
     */
    public function highlightPhoto(string $name): BinaryFileResponse
    {
        $stored = DB::table('site_settings')->where('key', 'club_profile')->value('value');
        $used = collect(json_decode((string) $stored, true)['highlights'] ?? [])->pluck('photo')->contains($name);
        abort_unless($used && Storage::disk('local')->exists(self::HIGHLIGHT_PHOTOS.'/'.$name), 404);

        return response()->file(Storage::disk('local')->path(self::HIGHLIGHT_PHOTOS.'/'.$name), ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'public, max-age=86400']);
    }

    private const SECTION_KINDS = ['programs' => 'program', 'activities' => 'activity', 'albums' => 'album', 'news' => 'news'];

    private const LISTING_TITLES = [
        'programs' => ['fr' => 'Nos programmes', 'ar' => 'برامجنا', 'en' => 'Our programmes'],
        'activities' => ['fr' => 'Agenda du club', 'ar' => 'أجندة النادي', 'en' => 'Club agenda'],
        'albums' => ['fr' => 'Albums photo', 'ar' => 'ألبومات الصور', 'en' => 'Photo albums'],
        'news' => ['fr' => 'Actualités du club', 'ar' => 'أخبار النادي', 'en' => 'Club news'],
    ];

    private const LISTING_DESCRIPTIONS = [
        'programs' => ['fr' => 'Quatre domaines de travail : vous pouvez rejoindre un ou plusieurs programmes, sans expérience préalable.', 'ar' => 'أربعة مجالات عمل. يمكنك المشاركة في واحد أو أكثر دون خبرة سابقة.', 'en' => 'Four areas of work. You can join one or several, with no previous experience.'],
        'activities' => ['fr' => 'Les prochains événements ouverts aux membres, et ceux qui ont déjà eu lieu.', 'ar' => 'الفعاليات القادمة المفتوحة للأعضاء، والفعاليات التي أُقيمت سابقاً.', 'en' => 'Upcoming events open to members, and the ones that have already taken place.'],
        'albums' => ['fr' => 'Des photos prises pendant les rencontres et les événements du club.', 'ar' => 'صور التُقطت خلال لقاءات النادي وفعالياته.', 'en' => 'Photos taken during the club’s meetings and events.'],
        'news' => ['fr' => 'Annonces et nouvelles du club.', 'ar' => 'إعلانات وأخبار من النادي.', 'en' => 'Announcements and updates from the club.'],
    ];

    /**
     * The records that have their own public address: the fixed content shipped with the site,
     * plus the activities created by the club staff.
     */
    private function addressableContents(): Collection
    {
        $fixed = collect(json_decode(file_get_contents(resource_path('js/siteContent.json')), true, 512, JSON_THROW_ON_ERROR));

        return $fixed->merge($this->publicContents()->map(fn (object $record): array => json_decode(json_encode($record), true)));
    }

    /**
     * Title, description, image and structured data of a public page, so that search engines
     * and link previews see real content before the React app starts.
     *
     * @return array{title: string, description: string, image: string, imageIsDefault: bool, url: string, type: string, alternates: array<string, string>, schema: array<string, mixed>}
     */
    /**
     * Link previews cope better with JPEG than WebP, so a club photo is shared in its JPEG copy
     * when there is one; pages without a photo share the club card.
     */
    private function shareImage(?string $cover): string
    {
        if ($cover === null) {
            return '/images/club/og-share.jpg';
        }
        $jpeg = preg_replace('/.webp$/', '.jpg', $cover);
        if ($jpeg !== $cover && str_starts_with($jpeg, '/images/club/') && is_file(public_path(urldecode($jpeg)))) {
            return $jpeg;
        }

        return $cover;
    }

    private function meta(string $locale, ?string $section, ?string $slug): array
    {
        $club = 'Club Élite des Jeunes';
        $contents = $this->addressableContents();
        $path = $section ? '/'.$section.($slug ? '/'.$slug : '') : '/';
        $record = null;
        if ($slug !== null) {
            $record = $contents->first(fn (array $item): bool => $item['kind'] === self::SECTION_KINDS[$section] && $item['slug'] === $slug);
        } elseif ($section === null || in_array($section, ['about', 'contact', 'privacy'], true)) {
            $record = $contents->first(fn (array $item): bool => $item['kind'] === 'page' && $item['slug'] === ($section ?? 'home'));
        }
        $text = $record['translations'][$locale] ?? [];
        $title = $text['title'] ?? (self::LISTING_TITLES[$section][$locale] ?? $club);
        $description = Str::limit(strip_tags($text['summary'] ?? $text['body'] ?? self::LISTING_DESCRIPTIONS[$section][$locale] ?? 'Club Élite des Jeunes — ateliers, rencontres et initiatives pour les jeunes.'), 200);
        $cover = $record['cover'] ?? $record['photos'][0]['url'] ?? null;
        $schema = ['@context' => 'https://schema.org', '@type' => 'Organization', 'name' => $club, 'url' => url('/'), 'logo' => url('/images/club/club-logo.png')];
        if ($record && $record['kind'] === 'activity' && ! empty($record['starts_at'])) {
            $schema = array_filter([
                '@context' => 'https://schema.org',
                '@type' => 'Event',
                'name' => $title,
                'description' => $description,
                'startDate' => $record['starts_at'],
                'eventAttendanceMode' => 'https://schema.org/OfflineEventAttendanceMode',
                'eventStatus' => 'https://schema.org/EventScheduled',
                'location' => ($record['location'] ?? null) ? ['@type' => 'Place', 'name' => $record['location'], 'address' => $record['location']] : null,
                'image' => $cover ? [url($cover)] : null,
                'organizer' => ['@type' => 'Organization', 'name' => $club, 'url' => url('/')],
            ]);
        }

        if ($record && $record['kind'] === 'news') {
            $schema = array_filter([
                '@context' => 'https://schema.org',
                '@type' => 'NewsArticle',
                'headline' => $title,
                'description' => $description,
                'image' => $cover ? [url($cover)] : null,
                'inLanguage' => $locale,
                'publisher' => ['@type' => 'Organization', 'name' => $club, 'url' => url('/')],
            ]);
        }
        $address = $path === '/' ? rtrim(url('/'), '/').'/' : url($path);

        return [
            'title' => $path === '/' ? $club : $title.' · '.$club,
            'description' => $description,
            'image' => url($this->shareImage($path === '/' ? null : $cover)),
            'imageIsDefault' => $path === '/' || $cover === null,
            'url' => $address.'?lang='.$locale,
            'type' => $record && $record['kind'] === 'news' ? 'article' : 'website',
            'alternates' => collect(['fr', 'ar', 'en'])->mapWithKeys(fn (string $code): array => [$code => $address.'?lang='.$code])->all(),
            'schema' => $schema,
        ];
    }

    public function page(Request $request, ?string $section = null, ?string $slug = null): View
    {
        if ($slug !== null) {
            $kind = self::SECTION_KINDS[$section] ?? null;
            abort_unless($kind && $this->addressableContents()->contains(fn (array $record): bool => $record['kind'] === $kind && $record['slug'] === $slug), 404);
        }
        $locale = in_array($request->query('lang'), ['fr', 'ar', 'en'], true) ? $request->query('lang') : 'fr';

        return view('public', ['locale' => $locale, 'meta' => $this->meta($locale, $section, $slug), 'siteData' => $this->index($request)]);
    }

    /**
     * One activity as a calendar file. Served with the text/calendar type, so Safari on iPhone
     * offers "Add to Calendar" and Android phones open it in their calendar app.
     * The club publishes a start time only, so the entry lasts two hours.
     */
    public function calendar(Request $request, string $slug): Response
    {
        $record = $this->addressableContents()->first(fn (array $item): bool => $item['kind'] === 'activity' && $item['slug'] === $slug && ! empty($item['starts_at']));
        abort_unless($record, 404);
        $locale = in_array($request->query('lang'), ['fr', 'ar', 'en'], true) ? $request->query('lang') : 'fr';
        $text = $record['translations'][$locale] ?? $record['translations']['fr'] ?? [];
        $start = Carbon::parse($record['starts_at'])->utc();
        $stamp = fn (Carbon $date): string => $date->copy()->utc()->format('Ymd\THis\Z');
        $escape = fn (?string $value): string => str_replace(['\\', "\r\n", "\n", ',', ';'], ['\\\\', '\\n', '\\n', '\\,', '\\;'], (string) $value);
        $page = url('/activities/'.$slug);

        $lines = array_filter([
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Club Elite des Jeunes//Website//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            'UID:'.$slug.'-'.$stamp($start).'@'.$request->getHost(),
            'DTSTAMP:'.$stamp(now()),
            'DTSTART:'.$stamp($start),
            'DTEND:'.$stamp($start->copy()->addHours(2)),
            'SUMMARY:'.$escape($text['title'] ?? 'Club Élite des Jeunes'),
            ! empty($text['summary']) ? 'DESCRIPTION:'.$escape($text['summary']) : null,
            ! empty($record['location']) ? 'LOCATION:'.$escape($record['location']) : null,
            'URL:'.$page,
            'END:VEVENT',
            'END:VCALENDAR',
        ]);

        return response(implode("\r\n", array_map($this->foldCalendarLine(...), $lines))."\r\n", 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'inline; filename="'.$slug.'.ics"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }

    /**
     * Calendar files limit a line to 75 bytes: longer lines continue on the next line after a space,
     * never cutting a multi-byte character in two.
     */
    private function foldCalendarLine(string $line): string
    {
        $parts = [];
        $current = '';
        foreach (mb_str_split($line) as $character) {
            if (strlen($current) + strlen($character) > (count($parts) ? 74 : 75)) {
                $parts[] = $current;
                $current = '';
            }
            $current .= $character;
        }
        $parts[] = $current;

        return implode("\r\n ", $parts);
    }

    public function sitemap(): Response
    {
        $paths = collect(['/', '/about', '/programs', '/activities', '/albums', '/news', '/contact', '/privacy'])
            ->merge($this->addressableContents()->filter(fn (array $record): bool => isset(array_flip(self::SECTION_KINDS)[$record['kind']]))->map(fn (array $record): string => '/'.array_flip(self::SECTION_KINDS)[$record['kind']].'/'.$record['slug']));

        return response()->view('sitemap', ['paths' => $paths->unique()->values()])->header('Content-Type', 'application/xml');
    }

    public function robots(): Response
    {
        return response("User-agent: *\nDisallow: /space\nDisallow: /api/\n\nSitemap: ".url('/sitemap.xml')."\n")->header('Content-Type', 'text/plain');
    }

    public function manage(): array
    {
        $comments = DB::table('site_comments')
            ->selectRaw('content_id, count(*) as total, sum(case when reply is null then 1 else 0 end) as unanswered')
            ->groupBy('content_id')
            ->get()
            ->keyBy('content_id');
        $contents = $this->content(DB::table('site_contents')->whereIn('kind', self::MANAGED_KINDS))->map(function (object $record) use ($comments): object {
            $record->comments_total = (int) ($comments[$record->id]->total ?? 0);
            $record->comments_unanswered = (int) ($comments[$record->id]->unanswered ?? 0);

            return $record;
        });

        return ['contents' => $contents, 'profile' => $this->profile(), 'active_members' => User::where('status', 'active')->whereNull('banned_at')->count()];
    }

    /**
     * Which texts must be filled in, in all three languages, before an item can be published.
     *
     * @return list<string>
     */
    private function requiredTexts(string $kind): array
    {
        return match ($kind) {
            'program', 'news' => ['title', 'summary', 'body'],
            default => ['title', 'summary'],
        };
    }

    /**
     * A readable, unused address built from the French title: "Skills and leadership" becomes skills-and-leadership.
     */
    private function newSlug(string $kind, ?string $title): string
    {
        $base = Str::limit(Str::slug((string) $title), 100, '') ?: $kind;
        $slug = $base;
        for ($number = 2; DB::table('site_contents')->where('kind', $kind)->where('slug', $slug)->exists(); $number++) {
            $slug = $base.'-'.$number;
        }

        return $slug;
    }

    public function save(Request $request, ?int $content = null): JsonResponse
    {
        $existing = $content ? DB::table('site_contents')->find($content) : null;
        abort_if($content && (! $existing || ! in_array($existing->kind, self::MANAGED_KINDS, true)), 404);
        $kind = $existing->kind ?? $request->input('kind');
        $required = $request->boolean('published') ? 'required' : 'nullable';
        $rules = [
            'kind' => ['required', Rule::in($existing ? [$existing->kind] : self::MANAGED_KINDS)],
            'slug' => [$kind === 'team' ? 'required' : 'nullable', 'string', 'max:150', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('site_contents')->where('kind', $kind)->ignore($content)],
            'published' => 'required|boolean',
            'position' => 'required|integer|min:0|max:10000',
            'translations' => 'required|array:fr,ar,en',
        ];
        if ($kind === 'team') {
            $rules['contact_email'] = ['sometimes', 'nullable', 'email:rfc', 'max:150', 'not_regex:/["?&=#%]/'];
            $rules['contact_phone'] = ['sometimes', 'nullable', 'string', 'regex:/^\+?[0-9 ]{8,18}$/'];
        }
        $needed = in_array($kind, self::MANAGED_KINDS, true) ? $this->requiredTexts($kind) : ['title', 'summary'];
        foreach (['fr', 'ar', 'en'] as $locale) {
            $rules["translations.$locale"] = 'required|array:title,summary,body';
            $rules["translations.$locale.title"] = (in_array('title', $needed, true) ? $required : 'nullable').'|string|max:180';
            $rules["translations.$locale.summary"] = (in_array('summary', $needed, true) ? $required : 'nullable').'|string|max:'.($kind === 'program' ? 220 : 700);
            $rules["translations.$locale.body"] = (in_array('body', $needed, true) ? $required : 'nullable').'|string|max:30000';
        }
        $data = $request->validate($rules);
        abort_if($existing && filled($data['slug'] ?? null) && $existing->slug !== $data['slug'], 422, 'The content address cannot be changed.');
        $data['slug'] = $existing->slug ?? ($data['slug'] ?? null) ?: $this->newSlug($kind, $data['translations']['fr']['title'] ?? null);
        $data['starts_at'] = null;
        $data['event_id'] = null;
        $data['translations'] = json_encode($data['translations'], JSON_UNESCAPED_UNICODE);
        $data['updated_at'] = now();
        if ($content) {
            DB::table('site_contents')->where('id', $content)->update($data);
        } else {
            $content = DB::table('site_contents')->insertGetId([...$data, 'created_at' => now()]);
        }

        return response()->json(['id' => $content, 'slug' => $data['slug']], $existing ? 200 : 201);
    }

    public function destroy(int $content): array
    {
        $record = DB::table('site_contents')->find($content);
        abort_unless($record && in_array($record->kind, self::MANAGED_KINDS, true), 404);
        $paths = DB::table('site_photos')->where('content_id', $content)->pluck('path');
        DB::table('site_contents')->where('id', $content)->delete();
        foreach ($paths as $path) {
            if (str_starts_with($path, 'site/')) {
                Storage::disk('local')->delete($path);
            }
        }

        return ['ok' => true];
    }

    public function upload(Request $request, int $content): JsonResponse
    {
        $record = DB::table('site_contents')->whereIn('kind', self::MANAGED_KINDS)->where('id', $content)->first();
        abort_unless($record, 404);
        $captionRule = $record->kind === 'team' ? 'required|string|max:250' : 'nullable|string|max:250';
        $data = $request->validate(['photo' => 'required|image|mimes:jpg,jpeg,png,webp|max:8192|dimensions:max_width=8000,max_height=8000', 'captions' => ($record->kind === 'team' ? 'required' : 'nullable').'|array:fr,ar,en', 'captions.fr' => $captionRule, 'captions.ar' => $captionRule, 'captions.en' => $captionRule, 'cover' => 'required|boolean']);
        $captions = ['fr' => '', 'ar' => '', 'en' => '', ...array_map(fn (?string $caption): string => (string) $caption, $data['captions'] ?? [])];
        $path = $request->file('photo')->store('site', 'local');
        $replaced = collect();
        try {
            $id = DB::transaction(function () use ($content, $data, $path, $captions, $record, &$replaced): int {
                abort_unless(DB::table('site_contents')->where('id', $content)->lockForUpdate()->first(), 404);
                if ($record->kind === 'program') {
                    $replaced = DB::table('site_photos')->where('content_id', $content)->pluck('path');
                    DB::table('site_photos')->where('content_id', $content)->delete();
                }
                $id = DB::table('site_photos')->insertGetId(['content_id' => $content, 'path' => $path, 'captions' => json_encode($captions, JSON_UNESCAPED_UNICODE), 'position' => (int) DB::table('site_photos')->where('content_id', $content)->max('position') + 1, 'created_at' => now(), 'updated_at' => now()]);
                $first = ! DB::table('site_contents')->where('id', $content)->whereNotNull('cover')->exists();
                if ($data['cover'] || $first || $record->kind === 'program') {
                    DB::table('site_contents')->where('id', $content)->update(['cover' => route('site.media', ['photo' => $id], false)]);
                }

                return $id;
            });
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }
        foreach ($replaced as $old) {
            if (str_starts_with($old, 'site/')) {
                Storage::disk('local')->delete($old);
            }
        }

        return response()->json(['id' => $id], 201);
    }

    /**
     * Edits the captions of a photo and, when asked, makes it the cover of its content.
     */
    public function updatePhoto(Request $request, int $content, int $photo): array
    {
        abort_unless(DB::table('site_contents')->whereIn('kind', self::MANAGED_KINDS)->where('id', $content)->exists(), 404);
        abort_unless(DB::table('site_photos')->where('content_id', $content)->where('id', $photo)->exists(), 404);
        $data = $request->validate(['captions' => 'sometimes|array:fr,ar,en', 'captions.*' => 'nullable|string|max:250', 'cover' => 'sometimes|boolean']);
        if (isset($data['captions'])) {
            $current = json_decode((string) DB::table('site_photos')->where('id', $photo)->value('captions'), true) ?: [];
            $merged = ['fr' => '', 'ar' => '', 'en' => '', ...$current, ...array_map(fn (?string $caption): string => (string) $caption, $data['captions'])];
            DB::table('site_photos')->where('id', $photo)->update(['captions' => json_encode($merged, JSON_UNESCAPED_UNICODE), 'updated_at' => now()]);
        }
        if ($request->boolean('cover')) {
            DB::table('site_contents')->where('id', $content)->update(['cover' => route('site.media', ['photo' => $photo], false), 'updated_at' => now()]);
        }

        return ['ok' => true];
    }

    public function removePhoto(int $content, int $photo): array
    {
        abort_unless(DB::table('site_contents')->whereIn('kind', self::MANAGED_KINDS)->where('id', $content)->exists(), 404);
        $record = DB::table('site_photos')->where('content_id', $content)->find($photo);
        abort_unless($record, 404);
        DB::transaction(function () use ($content, $photo): void {
            DB::table('site_contents')->where('id', $content)->where('cover', route('site.media', ['photo' => $photo], false))->update(['cover' => null]);
            DB::table('site_photos')->where('id', $photo)->delete();
        });
        if (str_starts_with($record->path, 'site/')) {
            Storage::disk('local')->delete($record->path);
        }

        return ['ok' => true];
    }

    public function media(Request $request, int $photo): BinaryFileResponse
    {
        $record = DB::table('site_photos')->find($photo);
        abort_unless($record, 404);
        abort_unless(DB::table('site_contents')->whereIn('kind', self::MANAGED_KINDS)->where('id', $record->content_id)->exists(), 404);
        $admin = $request->user()?->isAdministrator() && $request->user()->status === 'active' && ! $request->user()->banned_at;
        abort_unless($admin || $this->published()->where('id', $record->content_id)->exists(), 404);
        $path = str_starts_with($record->path, 'reference/') ? public_path('images/club/'.basename($record->path)) : Storage::disk('local')->path($record->path);
        abort_unless(is_file($path), 404);

        return response()->file($path, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }
}
