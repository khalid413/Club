<?php

namespace App\Http\Controllers;

use App\Models\ClubEvent;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PublicSiteController extends Controller
{
    private function published(): Builder
    {
        return DB::table('site_contents')->where('kind', 'team')->where('published', true);
    }

    private function content(Builder $query): Collection
    {
        $records = $query->orderBy('position')->orderByDesc('id')->get();
        $photos = DB::table('site_photos')->whereIn('content_id', $records->pluck('id'))->orderBy('position')->orderBy('id')->get()->map(function (object $photo): object {
            $photo->captions = json_decode($photo->captions, true);
            $photo->url = route('site.media', ['photo' => $photo->id], false);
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
        $contents = $this->content($this->published());
        $events = ClubEvent::whereNull('capacity')->doesntHave('recipients')->orderByRaw('starts_at IS NULL')->orderBy('starts_at')->get(['id', 'title', 'description', 'location', 'starts_at', 'cover']);
        foreach ($events as $event) {
            $text = ['title' => $event->title, 'summary' => Str::limit($event->description ?? '', 240), 'body' => $event->description ?? ''];
            $contents->push((object) ['id' => 'event-'.$event->id, 'kind' => 'activity', 'slug' => 'event-'.$event->id, 'event_id' => $event->id, 'starts_at' => $event->starts_at?->toIso8601String(), 'location' => $event->location, 'cover' => $event->cover ? Storage::disk('public')->url($event->cover) : null, 'translations' => ['fr' => $text, 'ar' => $text, 'en' => $text], 'photos' => [], 'published' => true]);
        }

        return $contents;
    }

    /**
     * The club facts shown on the public website and edited by administrators.
     *
     * @return array{city: array{fr: ?string, ar: ?string, en: ?string}, founded_year: ?int, members_count: ?int, highlights: list<array{date: ?string, title: array{fr: string, ar: string, en: string}, summary: array{fr: ?string, ar: ?string, en: ?string}}>}
     */
    private function profile(): array
    {
        $stored = DB::table('site_settings')->where('key', 'club_profile')->value('value');
        $profile = $stored ? json_decode($stored, true) : [];

        return [
            'city' => ['fr' => null, 'ar' => null, 'en' => null, ...($profile['city'] ?? [])],
            'founded_year' => $profile['founded_year'] ?? null,
            'members_count' => $profile['members_count'] ?? null,
            'highlights' => $profile['highlights'] ?? [],
            'socials' => array_key_exists('socials', $profile)
                ? ['whatsapp' => null, 'instagram' => null, 'facebook' => null, ...$profile['socials']]
                : self::DEFAULT_SOCIALS,
        ];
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
            // A club about to launch can already give next year as its founding year.
            'founded_year' => 'nullable|integer|min:1900|max:'.(now()->year + 1),
            'members_count' => 'nullable|integer|min:0|max:1000000',
            'highlights' => 'present|array|max:6',
            'highlights.*' => 'array:date,title,summary',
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
            $rules["highlights.*.title.$locale"] = 'required|string|max:160';
            $rules["highlights.*.summary.$locale"] = 'nullable|string|max:400';
        }
        $data = $request->validate($rules);
        $profile = [
            'city' => array_map(fn (?string $city): ?string => filled($city) ? trim($city) : null, ['fr' => null, 'ar' => null, 'en' => null, ...$data['city']]),
            'founded_year' => $data['founded_year'] ?? null,
            'members_count' => $data['members_count'] ?? null,
            'highlights' => array_map(fn (array $highlight): array => [
                'date' => $highlight['date'] ?? null,
                'title' => $highlight['title'],
                'summary' => ['fr' => null, 'ar' => null, 'en' => null, ...($highlight['summary'] ?? [])],
            ], $data['highlights']),
            'socials' => array_key_exists('socials', $data)
                ? [
                    'whatsapp' => $this->whatsappNumber($data['socials']['whatsapp'] ?? null),
                    'instagram' => $this->cleanLink($data['socials']['instagram'] ?? null),
                    'facebook' => $this->cleanLink($data['socials']['facebook'] ?? null),
                ]
                : $this->profile()['socials'],
        ];
        DB::table('site_settings')->updateOrInsert(['key' => 'club_profile'], ['value' => json_encode($profile, JSON_UNESCAPED_UNICODE)]);

        return $this->profile();
    }

    public function page(Request $request, ?string $section = null, ?string $slug = null): View
    {
        if ($slug !== null) {
            $kind = ['programs' => 'program', 'activities' => 'activity', 'albums' => 'album', 'news' => 'news', 'achievements' => 'achievement'][$section] ?? null;
            $records = $section === 'activities' ? $this->publicContents() : collect(json_decode(file_get_contents(resource_path('js/siteContent.json')), false, 512, JSON_THROW_ON_ERROR));
            abort_unless($kind && $records->contains(fn (object $record): bool => $record->kind === $kind && $record->slug === $slug), 404);
        }
        $locale = in_array($request->query('lang'), ['fr', 'ar', 'en'], true) ? $request->query('lang') : 'fr';

        return view('public', ['locale' => $locale]);
    }

    public function manage(): array
    {
        return ['contents' => $this->content(DB::table('site_contents')->where('kind', 'team')), 'profile' => $this->profile(), 'active_members' => User::where('status', 'active')->whereNull('banned_at')->count()];
    }

    public function save(Request $request, ?int $content = null): JsonResponse
    {
        $existing = $content ? DB::table('site_contents')->find($content) : null;
        abort_if($content && (! $existing || $existing->kind !== 'team'), 404);
        $rules = ['kind' => ['required', Rule::in(['team'])], 'slug' => ['required', 'string', 'max:150', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('site_contents')->where('kind', $request->input('kind'))->ignore($content)], 'published' => 'required|boolean', 'position' => 'required|integer|min:0|max:10000', 'translations' => 'required|array:fr,ar,en'];
        foreach (['fr', 'ar', 'en'] as $locale) {
            $rules["translations.$locale"] = 'required|array:title,summary,body';
            $rules["translations.$locale.title"] = ($request->boolean('published') ? 'required' : 'nullable').'|string|max:180';
            $rules["translations.$locale.summary"] = ($request->boolean('published') ? 'required' : 'nullable').'|string|max:700';
            $rules["translations.$locale.body"] = 'nullable|string|max:30000';
        }
        $data = $request->validate($rules);
        abort_if($existing && $existing->slug !== $data['slug'], 422, 'The content address cannot be changed.');
        $data['starts_at'] = null;
        $data['event_id'] = null;
        $data['translations'] = json_encode($data['translations'], JSON_UNESCAPED_UNICODE);
        $data['updated_at'] = now();
        if ($content) {
            DB::table('site_contents')->where('id', $content)->update($data);
        } else {
            $content = DB::table('site_contents')->insertGetId([...$data, 'created_at' => now()]);
        }

        return response()->json(['id' => $content], $existing ? 200 : 201);
    }

    public function destroy(int $content): array
    {
        $record = DB::table('site_contents')->find($content);
        abort_unless($record && $record->kind === 'team', 404);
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
        abort_unless(DB::table('site_contents')->where('kind', 'team')->where('id', $content)->exists(), 404);
        $data = $request->validate(['photo' => 'required|image|mimes:jpg,jpeg,png,webp|max:8192|dimensions:max_width=8000,max_height=8000', 'captions' => 'required|array:fr,ar,en', 'captions.fr' => 'required|string|max:250', 'captions.ar' => 'required|string|max:250', 'captions.en' => 'required|string|max:250', 'cover' => 'required|boolean']);
        $path = $request->file('photo')->store('site', 'local');
        try {
            $id = DB::transaction(function () use ($content, $data, $path): int {
                abort_unless(DB::table('site_contents')->where('id', $content)->lockForUpdate()->first(), 404);
                $id = DB::table('site_photos')->insertGetId(['content_id' => $content, 'path' => $path, 'captions' => json_encode($data['captions'], JSON_UNESCAPED_UNICODE), 'created_at' => now(), 'updated_at' => now()]);
                if ($data['cover']) {
                    DB::table('site_contents')->where('id', $content)->update(['cover' => route('site.media', ['photo' => $id], false)]);
                }

                return $id;
            });
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }

        return response()->json(['id' => $id], 201);
    }

    public function removePhoto(int $content, int $photo): array
    {
        abort_unless(DB::table('site_contents')->where('kind', 'team')->where('id', $content)->exists(), 404);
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
        abort_unless(DB::table('site_contents')->where('kind', 'team')->where('id', $record->content_id)->exists(), 404);
        $admin = $request->user()?->role === 'admin' && $request->user()->status === 'active' && ! $request->user()->banned_at;
        abort_unless($admin || $this->published()->where('id', $record->content_id)->exists(), 404);
        $path = str_starts_with($record->path, 'reference/') ? public_path('images/club/'.basename($record->path)) : Storage::disk('local')->path($record->path);
        abort_unless(is_file($path), 404);

        return response()->file($path, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }
}
