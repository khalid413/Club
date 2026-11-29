<?php

namespace App\Http\Controllers;

use App\Models\ClubEvent;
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
        return DB::table('site_contents')->where('published', true)->where(function (Builder $query): void {
            $query->whereNull('event_id')->orWhereIn('event_id', ClubEvent::whereNull('capacity')->doesntHave('recipients')->select('id'));
        });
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
        $events = ClubEvent::whereNull('capacity')->doesntHave('recipients')->orderBy('starts_at')->get(['id', 'title', 'description', 'location', 'starts_at', 'cover']);
        $linked = $contents->where('kind', 'activity')->whereNotNull('event_id')->keyBy('event_id');
        foreach ($events as $event) {
            if ($linked->has($event->id)) {
                $linked->get($event->id)->starts_at = $event->starts_at->toIso8601String();
                $linked->get($event->id)->location = $event->location;

                continue;
            }
            $text = ['title' => $event->title, 'summary' => Str::limit($event->description ?? '', 240), 'body' => $event->description ?? ''];
            $contents->push((object) ['id' => 'event-'.$event->id, 'kind' => 'activity', 'slug' => 'event-'.$event->id, 'event_id' => $event->id, 'starts_at' => $event->starts_at->toIso8601String(), 'location' => $event->location, 'cover' => $event->cover ? Storage::disk('public')->url($event->cover) : null, 'translations' => ['fr' => $text, 'ar' => $text, 'en' => $text], 'photos' => [], 'published' => true]);
        }

        return $contents;
    }

    public function index(Request $request): array
    {
        return ['contents' => $this->publicContents(), 'contact' => json_decode(DB::table('site_settings')->where('key', 'contact')->value('value') ?? '{}', true), 'has_space' => $request->user()?->status === 'active'];
    }

    public function page(Request $request, ?string $section = null, ?string $slug = null): View
    {
        if ($slug !== null) {
            $kind = ['programs' => 'program', 'activities' => 'activity', 'albums' => 'album', 'news' => 'news', 'achievements' => 'achievement'][$section] ?? null;
            abort_unless($kind && $this->publicContents()->contains(fn (object $record): bool => $record->kind === $kind && $record->slug === $slug), 404);
        }
        $locale = in_array($request->query('lang'), ['fr', 'ar', 'en'], true) ? $request->query('lang') : 'fr';

        return view('public', ['locale' => $locale]);
    }

    public function manage(): array
    {
        return ['contents' => $this->content(DB::table('site_contents')), 'contact' => json_decode(DB::table('site_settings')->where('key', 'contact')->value('value') ?? '{}', true), 'events' => ClubEvent::whereNull('capacity')->doesntHave('recipients')->orderBy('starts_at')->get(['id', 'title', 'starts_at'])];
    }

    public function save(Request $request, ?int $content = null): JsonResponse
    {
        $existing = $content ? DB::table('site_contents')->find($content) : null;
        abort_if($content && ! $existing, 404);
        $rules = ['kind' => ['required', Rule::in(['page', 'program', 'activity', 'album', 'news', 'achievement', 'team', 'about-section'])], 'slug' => ['required', 'string', 'max:150', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('site_contents')->where('kind', $request->input('kind'))->ignore($content)], 'published' => 'required|boolean', 'position' => 'required|integer|min:0|max:10000', 'starts_at' => 'nullable|date', 'event_id' => 'nullable|integer|exists:events,id', 'translations' => 'required|array:fr,ar,en'];
        foreach (['fr', 'ar', 'en'] as $locale) {
            $rules["translations.$locale"] = 'required|array:title,summary,body';
            $rules["translations.$locale.title"] = ($request->boolean('published') ? 'required' : 'nullable').'|string|max:180';
            $rules["translations.$locale.summary"] = ($request->boolean('published') ? 'required' : 'nullable').'|string|max:700';
            $rules["translations.$locale.body"] = 'nullable|string|max:30000';
        }
        $data = $request->validate($rules);
        abort_if($data['kind'] === 'about-section' && ! in_array($data['slug'], ['mission', 'vision', 'values', 'team'], true), 422, 'Choose a supported About section.');
        abort_if($data['kind'] === 'activity' && preg_match('/^event-[0-9]+$/', $data['slug']), 422, 'This address is reserved for events.');
        abort_if($existing && ($existing->kind !== $data['kind'] || $existing->slug !== $data['slug']), 422, 'The content address cannot be changed.');
        abort_if($data['kind'] === 'page' && ! in_array($data['slug'], ['home', 'about', 'contact', 'privacy'], true), 422, 'Choose a supported page.');
        abort_if($data['kind'] === 'page' && ! $data['published'], 422, 'Main pages must remain published.');
        abort_if($data['kind'] === 'activity' && $data['published'] && empty($data['starts_at']), 422, 'Published activities need a date.');
        if (! empty($data['event_id'])) {
            abort_unless($data['kind'] === 'activity' && ClubEvent::whereKey($data['event_id'])->whereNull('capacity')->doesntHave('recipients')->exists(), 422, 'Only public events can be linked.');
        }
        $data['starts_at'] = empty($data['starts_at']) ? null : Carbon::parse($data['starts_at'])->setTimezone(config('app.timezone'));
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
        abort_unless($record, 404);
        abort_if($record->kind === 'page', 422, 'Main pages cannot be deleted.');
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
        abort_unless(DB::table('site_contents')->where('id', $content)->exists(), 404);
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
        $admin = $request->user()?->role === 'admin' && $request->user()->status === 'active' && ! $request->user()->banned_at;
        abort_unless($admin || $this->published()->where('id', $record->content_id)->exists(), 404);
        $path = str_starts_with($record->path, 'reference/') ? public_path('images/club/'.basename($record->path)) : Storage::disk('local')->path($record->path);
        abort_unless(is_file($path), 404);

        return response()->file($path, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    public function contact(Request $request): array
    {
        $data = $request->validate(['email' => 'nullable|email|max:200', 'phone' => ['nullable', 'regex:/^\+?[0-9 ()-]{6,25}$/'], 'address' => 'required|array:fr,ar,en', 'address.*' => 'nullable|string|max:400', 'instagram' => 'nullable|url:https|max:500', 'facebook' => 'nullable|url:https|max:500']);
        DB::table('site_settings')->updateOrInsert(['key' => 'contact'], ['value' => json_encode($data, JSON_UNESCAPED_UNICODE)]);

        return ['ok' => true];
    }
}
