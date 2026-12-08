<?php

namespace App\Http\Controllers;

use App\Mail\MembershipApproved;
use App\Models\Absence;
use App\Models\ClubEvent;
use App\Models\Meeting;
use App\Models\User;
use App\Notifications\ClubNotifier;
use App\Notifications\EventDateAnnounced;
use App\Notifications\EventPublished;
use App\Notifications\MembershipRequested;
use App\Notifications\PasswordChanged;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Throwable;

use function Illuminate\Support\defer;

class ClubController extends Controller
{
    public function register(Request $r)
    {
        $data = $r->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:255|unique:users', 'phone' => ['required', 'regex:/^\+?[0-9]{8,15}$/', 'unique:users'], 'photo' => 'required|image|mimes:jpg,jpeg,png,webp|max:4096']);
        $data['photo'] = $r->file('photo')->store('members', 'public');
        $claim = Str::random(40);
        $user = User::create([...$data, 'password' => Str::random(40), 'qr_token' => (string) Str::uuid(), 'claim_hash' => hash('sha256', $claim)]);
        ClubNotifier::send(ClubNotifier::administrators(), new MembershipRequested($user));

        return response()->json(['ticket' => $user->ticket(), 'claim' => $claim], 201);
    }

    public function login(Request $r)
    {
        $data = $r->validate(['login' => 'required|string', 'password' => 'required|string']);
        $field = str_contains($data['login'], '@') ? 'email' : 'phone';
        if (! Auth::attempt([$field => $data['login'], 'password' => $data['password'], 'status' => 'active'])) {
            return response()->json(['message' => 'Incorrect credentials or your account is not active yet.'], 422);
        }
        $r->session()->regenerate();

        return $this->me($r);
    }

    public function logout(Request $r)
    {
        Auth::logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();

        return ['ok' => true];
    }

    public function me(Request $r)
    {
        return ['csrf' => csrf_token(), 'user' => $r->user(), 'ticket' => $r->user()->ticket(), 'visits' => DB::table('attendances')->where('user_id', $r->user()->id)->where('day', '>=', now('Africa/Casablanca')->subDays(400)->toDateString())->orderByDesc('checked_in_at')->get(['id', 'day', 'checked_in_at'])];
    }

    /**
     * Lets members update their own name, contact details and photo.
     */
    public function updateProfile(Request $r): User
    {
        $user = $r->user();
        $data = $r->validate([
            'name' => 'sometimes|required|string|max:120',
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users')->ignore($user->id)],
            'phone' => ['sometimes', 'required', 'regex:/^\+?[0-9]{8,15}$/', Rule::unique('users')->ignore($user->id)],
            'photo' => 'sometimes|image|mimes:jpg,jpeg,png,webp|max:4096',
        ]);
        if ($r->hasFile('photo')) {
            $previous = $user->photo;
            $data['photo'] = $r->file('photo')->store('members', 'public');
            if ($previous) {
                Storage::disk('public')->delete($previous);
            }
        }
        $user->update($data);

        return $user->fresh();
    }

    /**
     * Changes the member's password after checking the current one, then tells them about it.
     */
    public function changePassword(Request $r): User
    {
        $data = $r->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8|max:128|confirmed|different:current_password',
        ]);
        $user = $r->user();
        abort_unless(Hash::check($data['current_password'], $user->password), 422, 'The current password is incorrect.');
        $user->update(['password' => $data['password'], 'password_changed_at' => now()]);
        ClubNotifier::send($user, new PasswordChanged);

        return $user->fresh();
    }

    public function users()
    {
        return User::where('role', 'member')->latest()->get();
    }

    public function updateUser(Request $r, User $user): User
    {
        abort_if($user->isSuperAdmin() || ($user->role === 'admin' && ! $r->user()->isSuperAdmin()), 403);
        abort_if($user->banned_at, 422, 'Reactivate this member from Jail first.');
        $data = $r->validate(['name' => 'sometimes|required|string|max:120', 'email' => ['sometimes', 'required', 'email', Rule::unique('users')->ignore($user->id)], 'phone' => ['sometimes', 'required', 'regex:/^\+?[0-9]{8,15}$/', Rule::unique('users')->ignore($user->id)], 'status' => ['sometimes', Rule::in(['active', 'suspended'])], 'password' => 'nullable|string|min:8|max:128']);
        $approving = $user->status === 'pending';
        if ($approving) {
            // A request becomes a member when the administrator approves it; without a typed password one is generated.
            $data['status'] = 'active';
            $data['password'] = $data['password'] ?? Str::password(10, symbols: false);
        }
        $temporaryPassword = $data['password'] ?? null;
        if (empty($data['password'])) {
            unset($data['password']);
        } else {
            $data['password_changed_at'] = null;
        }
        if ($approving) {
            $data['welcome_password'] = Crypt::encryptString($temporaryPassword);
            $data['welcome_password_expires_at'] = now()->addDay();
            $data['approved_at'] = now();
        }
        $user->update($data);
        if ($approving) {
            $this->sendWelcome($user, $temporaryPassword);
            $user->setAttribute('temporary_password', $temporaryPassword);
        }

        return $user;
    }

    /**
     * Gives a member who never changed their first password a new one and emails it, for when the
     * welcome email and the one-time ticket screen were both missed. The old password stops working.
     */
    public function resendLogin(User $user): User
    {
        abort_unless($user->role === 'member' && $user->status === 'active' && ! $user->banned_at, 422, 'Only an active member can receive a new login.');
        abort_if($user->password_changed_at, 422, 'This member already chose their own password.');
        $temporaryPassword = Str::password(10, symbols: false);
        $user->forceFill(['password' => $temporaryPassword, 'welcome_password' => null, 'welcome_password_expires_at' => null, 'claim_hash' => null])->save();
        $this->sendWelcome($user, $temporaryPassword);
        $user->setAttribute('temporary_password', $temporaryPassword);

        return $user;
    }

    /**
     * Emails the new member their login and first password after the response, so a mail failure never blocks the approval.
     */
    private function sendWelcome(User $user, string $temporaryPassword): void
    {
        defer(function () use ($user, $temporaryPassword): void {
            try {
                Mail::to($user->email)->send(new MembershipApproved($user, $temporaryPassword));
            } catch (Throwable $exception) {
                report($exception);
            }
        });
    }

    /**
     * Lets the waiting applicant's ticket page know whether the request was approved. When it was,
     * and the caller holds the private claim code given at registration (never part of the QR),
     * the encrypted first password is handed over once and then erased.
     */
    public function ticketStatus(Request $r): JsonResponse
    {
        $data = $r->validate(['token' => 'required|uuid', 'claim' => 'nullable|string|max:100']);
        $user = User::where('qr_token', $data['token'])->where('role', 'member')->first();
        $status = $user ? ($user->status === 'active' && ! $user->banned_at ? 'active' : 'pending') : 'gone';
        $payload = ['status' => $status];

        $claimed = $user && filled($data['claim'] ?? null) && $user->claim_hash && hash_equals($user->claim_hash, hash('sha256', $data['claim']));
        if ($status === 'active' && $claimed && $user->welcome_password && $user->welcome_password_expires_at?->isFuture()) {
            $payload += ['email' => $user->email, 'password' => Crypt::decryptString($user->welcome_password)];
        }
        if ($status === 'active' && $user->welcome_password) {
            $user->forceFill(['welcome_password' => null, 'welcome_password_expires_at' => null, 'claim_hash' => null])->save();
        }

        return response()->json($payload)->header('Cache-Control', 'no-store, private');
    }

    /**
     * Refuses a membership request: the request and its photo are deleted, so the person is
     * never listed as a member and can apply again later.
     *
     * @return array{ok: bool}
     */
    public function refuseRequest(User $user): array
    {
        abort_unless($user->role === 'member' && $user->status === 'pending', 422, 'Only a pending membership request can be refused.');
        if ($user->photo) {
            Storage::disk('public')->delete($user->photo);
        }
        $user->delete();

        return ['ok' => true];
    }

    public function scan(Request $r): array
    {
        $r->validate(['code' => 'required|string|max:2000', 'mode' => ['required', Rule::in(['attendance', 'activation'])]]);
        $parsed = json_decode($r->code, true);
        $token = is_array($parsed) ? ($parsed['token'] ?? '') : trim($r->code);
        $user = User::where('qr_token', $token)->when($r->mode === 'activation', fn ($query) => $query->where('role', 'member'))->first();
        abort_unless($user, 404, 'This ticket was not found.');
        if ($r->mode === 'activation') {
            abort_unless($r->user()->isAdministrator(), 403);

            return ['user' => $user];
        }

        return DB::transaction(function () use ($r, $user): array {
            $user = User::lockForUpdate()->findOrFail($user->id);
            abort_if($user->banned_at, 422, 'Check-in rejected: this member is banned after three remarks.');
            abort_unless($user->status === 'active', 422, 'This member must have an active account to check in.');
            $now = now();
            $day = $now->toDateString();
            $meeting = Meeting::where('day', $day)->first();
            abort_unless($meeting, 422, 'The meeting has not started yet.');
            abort_if($meeting->closed_at, 422, 'The meeting is over: check-in is closed.');
            $inserted = DB::table('attendances')->insertOrIgnore(['user_id' => $user->id, 'recorded_by' => $r->user()->id, 'day' => $day, 'checked_in_at' => $now]);
            // A member who had announced an absence but comes to the open meeting is present after all.
            Absence::where('user_id', $user->id)->where('day', $day)->delete();

            $checkedInAt = $inserted ? $now : DB::table('attendances')->where('user_id', $user->id)->where('day', $day)->value('checked_in_at');
            $late = $user->role === 'member' ? $this->lateMinutes(Meeting::where('day', $day)->value('created_at'), $checkedInAt) : 0;

            return ['user' => $user, 'duplicate' => ! $inserted, 'late_minutes' => $late, 'today' => DB::table('attendances')->where('day', $day)->count(), 'message' => $inserted ? $user->name.' checked in successfully.' : $user->name.' has already checked in today.'];
        }, 3);
    }

    public function attendance(Request $r): array
    {
        $d = $r->validate(['date' => 'required|date_format:Y-m-d', 'month' => 'required|date_format:Y-m']);

        $opened = Meeting::where('day', $d['date'])->value('created_at');

        return ['rows' => DB::table('attendances')->join('users', 'users.id', '=', 'attendances.user_id')->where('day', $d['date'])->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.photo', 'users.role', 'users.banned_at', 'attendances.checked_in_at', 'attendances.checked_out_at')->selectSub(DB::table('awards')->selectRaw('COUNT(*)')->whereColumn('awards.user_id', 'users.id')->where('awards.day', $d['date']), 'day_stars')->selectSub(DB::table('awards')->selectRaw('COALESCE(SUM(points), 0)')->whereColumn('awards.user_id', 'users.id')->where('awards.day', $d['date']), 'day_points')->orderByDesc('checked_in_at')->get()->map(fn (object $row): object => $this->withLateness($row, $opened)), 'days' => DB::table('attendances')->where('day', 'like', $d['month'].'%')->selectRaw('day,count(*) as total')->groupBy('day')->pluck('total', 'day'), 'members' => User::where('role', 'member')->where('status', 'active')->whereNull('banned_at')->count(), 'pending' => User::where('status', 'pending')->count(), 'today' => DB::table('attendances')->where('day', now()->toDateString())->count(),
            'meeting' => Meeting::where('day', $d['date'])->with('closer:id,name')->first(),
            'meetings' => Meeting::where('day', 'like', $d['month'].'%')->pluck('closed_at', 'day')->map(fn ($closedAt): bool => $closedAt !== null),
            'absences' => Absence::where('day', $d['date'])->with('user:id,name,email,phone,photo', 'reviewer:id,name')->orderBy('status')->get(),
            'pending_absences' => Absence::where('status', Absence::PENDING)->with('user:id,name,email,phone,photo')->orderBy('day')->get()];
    }

    /**
     * Records the time a person leaves. It only applies to today's check-in; a second call is
     * refused so the first exit time is never overwritten by mistake.
     *
     * @return array{checked_out_at: string}
     */
    public function checkOut(Request $r, User $user): array
    {
        $attendance = DB::table('attendances')->where('user_id', $user->id)->where('day', now()->toDateString());
        abort_unless($attendance->exists(), 404, 'This person has not checked in today.');
        abort_if($attendance->whereNotNull('checked_out_at')->exists(), 422, 'The exit was already recorded.');
        $now = now();
        DB::table('attendances')->where('user_id', $user->id)->where('day', $now->toDateString())->update(['checked_out_at' => $now]);

        return ['checked_out_at' => $now->toDateTimeString()];
    }

    /**
     * Cancels an exit recorded by mistake.
     *
     * @return array{ok: bool}
     */
    public function undoCheckOut(User $user): array
    {
        DB::table('attendances')->where('user_id', $user->id)->where('day', now()->toDateString())->update(['checked_out_at' => null]);

        return ['ok' => true];
    }

    /**
     * Adds the minutes a member arrived after the meeting was opened. Staff and administrators
     * are never late, and a day without a meeting has no lateness.
     */
    private function withLateness(object $row, mixed $openedAt): object
    {
        $row->late_minutes = $row->role === 'member' ? $this->lateMinutes($openedAt, $row->checked_in_at) : 0;

        return $row;
    }

    /**
     * Whole minutes between the opening of the meeting and the check-in; zero without a meeting.
     */
    private function lateMinutes(mixed $openedAt, mixed $checkedInAt): int
    {
        return $openedAt === null ? 0 : max(0, (int) Carbon::parse($openedAt)->diffInMinutes(Carbon::parse($checkedInAt), false));
    }

    public function events(Request $r)
    {
        $q = ClubEvent::withCount('bookings')->with('recipients:id,name', 'photos')->withExists(['bookings as booked' => fn ($q) => $q->where('users.id', $r->user()->id)]);
        if (! $r->user()->isAdministrator()) {
            $q->visibleTo($r->user());
        } else {
            $q->with('coordinators');
        }

        return $q->orderByRaw('starts_at IS NULL')->orderBy('starts_at')->get()->map(function ($event) use ($r) {
            if (! $r->user()->isAdministrator()) {
                $event->unsetRelation('recipients');
            }

            return $event;
        });
    }

    public function saveEvent(Request $r, ?ClubEvent $event = null)
    {
        $dateComingSoon = $r->boolean('date_coming_soon');
        $data = $r->validate(['title' => 'required|string|max:150', 'description' => 'required|string|max:5000', 'location' => 'nullable|string|max:200', 'date_coming_soon' => 'nullable|boolean', 'starts_at' => $dateComingSoon ? 'nullable' : 'required|date', 'capacity' => 'nullable|integer|min:1|max:100000', 'cover' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120', 'translations' => 'nullable|array:ar,en', 'translations.*' => 'nullable|array:title,description', 'translations.*.title' => 'nullable|string|max:150', 'translations.*.description' => 'nullable|string|max:5000', 'album_id' => ['nullable', Rule::exists('site_contents', 'id')->where('kind', 'album')], 'photos' => 'nullable|array|max:20', 'photos.*' => 'image|mimes:jpg,jpeg,png,webp|max:5120', 'remove_photos' => 'nullable|array', 'remove_photos.*' => 'integer', 'recipients' => 'nullable|array', 'recipients.*' => ['integer', Rule::exists('users', 'id')->where('role', 'member')->where('status', 'active')],
            'sync_coordinators' => 'nullable|boolean', 'coordinators' => 'nullable|array|max:12', 'coordinators.*' => 'array:id,name,photo,remove_photo,translations,email,phone', 'coordinators.*.id' => 'nullable|integer', 'coordinators.*.name' => 'required|string|max:120',
            'coordinators.*.photo' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120', 'coordinators.*.remove_photo' => 'nullable|boolean', 'coordinators.*.translations' => 'nullable|array:fr,ar,en', 'coordinators.*.translations.*' => 'nullable|array:role,description',
            'coordinators.*.translations.*.role' => 'nullable|string|max:120', 'coordinators.*.translations.*.description' => 'nullable|string|max:2000',
            'coordinators.*.email' => ['nullable', 'email:rfc', 'max:150', 'not_regex:/["?&=#%]/'], 'coordinators.*.phone' => ['nullable', 'string', 'regex:/^\+?[0-9 ]{8,18}$/']]);
        $coordinators = $r->boolean('sync_coordinators') ? ($data['coordinators'] ?? []) : null;
        unset($data['date_coming_soon'], $data['sync_coordinators'], $data['coordinators']);
        $data['starts_at'] = $dateComingSoon ? null : Carbon::parse($data['starts_at'])->setTimezone(config('app.timezone'));
        $previousDate = $event?->starts_at;
        $recipients = $data['recipients'] ?? [];
        unset($data['recipients']);
        $translations = collect($data['translations'] ?? [])->map(fn (array $texts): array => array_filter(array_map(fn (?string $text): string => trim((string) $text), $texts)))->filter()->all();
        $data['translations'] = $translations ?: null;
        $newPhotos = $r->file('photos', []);
        $removedPhotos = $data['remove_photos'] ?? [];
        unset($data['photos'], $data['remove_photos']);
        if ($r->hasFile('cover')) {
            $data['cover'] = $r->file('cover')->store('events', 'public');
        } else {
            unset($data['cover']);
        }

        $created = $event === null;
        $previousRecipients = $event ? $event->recipients()->pluck('users.id') : collect();
        $removedFiles = [];
        $saved = DB::transaction(function () use ($event, $data, $recipients, $newPhotos, $removedPhotos, $coordinators, &$removedFiles) {
            if ($event) {
                $event = ClubEvent::lockForUpdate()->findOrFail($event->id);
                abort_if(! empty($data['capacity']) && $data['capacity'] < $event->bookings()->count(), 422, 'Capacity cannot be lower than existing bookings.');
                $event->update($data);
            } else {
                $event = ClubEvent::create($data);
            }
            $event->recipients()->sync($recipients);
            $removedFiles = $event->photos()->whereIn('id', $removedPhotos)->pluck('path')->all();
            $event->photos()->whereIn('id', $removedPhotos)->delete();
            $position = (int) $event->photos()->max('position');
            foreach ($newPhotos as $photo) {
                $event->photos()->create(['path' => $photo->store('events', 'public'), 'position' => ++$position]);
            }
            if ($recipients) {
                $remove = $event->bookings()->whereNotIn('users.id', $recipients)->pluck('users.id');
                $event->bookings()->detach($remove);
            }
            if ($coordinators !== null) {
                $this->syncCoordinators($event, $coordinators, $removedFiles);
            }

            return $event;
        });
        Storage::disk('public')->delete($removedFiles);
        $upcoming = $saved->starts_at === null || $saved->starts_at->isFuture();
        $dateAnnounced = ! $created && $previousDate === null && $saved->starts_at?->isFuture();
        $invitation = $recipients !== [];
        // An event with selected members is announced to them only; otherwise to every active member,
        // and to the staff and administrators too, except the person who just saved it.
        $audience = User::whereIn('role', $invitation ? ['member'] : ['member', 'staff', 'admin', 'super_admin'])->where('status', 'active')->whereNull('banned_at')
            ->where('id', '!=', $r->user()->id)
            ->when($invitation, fn ($query) => $query->whereIn('id', $recipients));
        if (($created && $upcoming) || $dateAnnounced) {
            ClubNotifier::send($audience->get(), $created ? new EventPublished($saved, $invitation) : new EventDateAnnounced($saved));
        } elseif ($upcoming && $invitation && $previousRecipients->isNotEmpty()) {
            // Members added to the selection after publication receive their invitation now.
            $added = array_diff($recipients, $previousRecipients->all());
            ClubNotifier::send($audience->whereIn('id', $added)->get(), new EventPublished($saved, true));
        }

        return $saved;
    }

    /**
     * Makes the event's coordinators match the submitted list, in order: existing ones are
     * updated, new ones created and missing ones removed together with their photos.
     *
     * @param  list<array<string, mixed>>  $items
     * @param  list<string>  $removedFiles
     */
    private function syncCoordinators(ClubEvent $event, array $items, array &$removedFiles): void
    {
        $existing = $event->coordinators()->get()->keyBy('id');
        $kept = [];
        foreach (array_values($items) as $position => $item) {
            $coordinator = isset($item['id']) ? $existing->get((int) $item['id']) : null;
            $texts = collect($item['translations'] ?? [])->map(fn (array $text): array => array_filter(array_map(fn (?string $value): string => trim((string) $value), $text)))->filter()->all();
            $photo = $coordinator?->photo;
            if (($item['photo'] ?? null) instanceof UploadedFile) {
                if ($photo) {
                    $removedFiles[] = $photo;
                }
                $photo = $item['photo']->store('events/coordinators', 'public');
            } elseif (! empty($item['remove_photo']) && $photo) {
                $removedFiles[] = $photo;
                $photo = null;
            }
            $attributes = ['name' => trim($item['name']), 'photo' => $photo, 'translations' => $texts ?: null, 'email' => filled($item['email'] ?? null) ? $item['email'] : null, 'phone' => filled($item['phone'] ?? null) ? $item['phone'] : null, 'position' => $position];
            if ($coordinator) {
                $coordinator->update($attributes);
            } else {
                $coordinator = $event->coordinators()->create($attributes);
            }
            $kept[] = $coordinator->id;
        }
        foreach ($existing->except($kept) as $removed) {
            if ($removed->photo) {
                $removedFiles[] = $removed->photo;
            }
        }
        $event->coordinators()->whereNotIn('id', $kept)->delete();
    }

    public function deleteEvent(ClubEvent $event)
    {
        $files = [...$event->photos()->pluck('path')->all(), ...$event->coordinators()->whereNotNull('photo')->pluck('photo')->all()];
        $event->delete();
        Storage::disk('public')->delete($files);

        return ['ok' => true];
    }

    public function book(Request $r, ClubEvent $event): array
    {
        abort_unless(ClubEvent::visibleTo($r->user())->whereKey($event->id)->exists(), 403);

        return DB::transaction(function () use ($r, $event) {
            $event = ClubEvent::lockForUpdate()->findOrFail($event->id);
            abort_if($event->starts_at?->isPast(), 422, 'This event has already started.');
            if ($event->bookings()->where('users.id', $r->user()->id)->exists()) {
                $event->bookings()->detach($r->user()->id);

                return ['booked' => false];
            }
            abort_if($event->capacity && $event->bookings()->count() >= $event->capacity, 422, 'This event is fully booked.');
            $event->bookings()->attach($r->user()->id);

            return ['booked' => true];
        });
    }
}
