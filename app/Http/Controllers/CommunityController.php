<?php

namespace App\Http\Controllers;

use App\Models\Absence;
use App\Models\ClubEvent;
use App\Models\User;
use App\Notifications\ClubNotifier;
use App\Notifications\FeedbackReceived;
use App\Notifications\FeedbackReplied;
use App\Notifications\StarsAwarded;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class CommunityController extends Controller
{
    public function users(Request $request): Collection
    {
        return User::query()->select('users.*')
            ->when(! $request->user()->isAdministrator(), fn ($query) => $query->where('role', 'member'))
            ->selectSub(DB::table('awards')->selectRaw('COALESCE(SUM(points), 0)')->whereColumn('user_id', 'users.id'), 'score')
            ->selectSub(DB::table('awards')->selectRaw('COUNT(*)')->whereColumn('user_id', 'users.id'), 'stars')
            ->selectSub(DB::table('remarks')->selectRaw('COUNT(*)')->whereColumn('user_id', 'users.id')->whereNull('archived_at'), 'remark_count')
            ->orderByDesc('score')->orderBy('name')->get();
    }

    public function role(Request $request, User $user): User
    {
        $data = $request->validate(['role' => ['required', Rule::in(['super_admin', 'admin', 'staff', 'member'])], 'code' => ['nullable', 'string', 'max:50']]);
        $actor = $request->user();
        abort_if($user->isSuperAdmin() && ! $actor->isSuperAdmin(), 403, 'Only a super administrator can change a super administrator.');
        if ($data['role'] === 'super_admin' && ! $user->isSuperAdmin()) {
            $expected = (string) config('club.super_admin_code');
            abort_if($expected === '', 403, 'The super administrator code is not configured on this server.');
            abort_unless(hash_equals($expected, (string) ($data['code'] ?? '')), 403, 'The super administrator code is not correct.');
        }
        unset($data['code']);

        return DB::transaction(function () use ($user, $data): User {
            $administrators = User::whereIn('role', User::ADMIN_ROLES)->where('status', 'active')->whereNull('banned_at')->orderBy('id')->lockForUpdate()->get();
            $user = User::lockForUpdate()->findOrFail($user->id);
            abort_unless($user->status === 'active' && ! $user->banned_at, 422, 'Only active accounts can change role.');
            abort_if($user->isAdministrator() && ! in_array($data['role'], User::ADMIN_ROLES, true) && $administrators->count() <= 1, 422, 'The club must keep at least one administrator.');
            abort_if($user->isSuperAdmin() && $data['role'] !== 'super_admin' && $administrators->where('role', 'super_admin')->count() <= 1, 422, 'The club must keep at least one super administrator.');
            $user->update($data);

            return $user;
        }, 3);
    }

    /**
     * Permanently deletes an account. Only a super administrator may do it, never to themself and
     * never to another super administrator. What the person recorded for the club (check-ins, stars,
     * remarks, meetings) is kept and credited to the super administrator who deletes the account.
     *
     * @return array{ok: bool}
     */
    public function destroy(Request $request, User $user): array
    {
        $actor = $request->user();
        abort_unless($actor->isSuperAdmin(), 403);
        abort_if($user->id === $actor->id, 422, 'You cannot delete your own account.');
        abort_if($user->isSuperAdmin(), 422, 'Remove the super administrator role before deleting this account.');

        DB::transaction(function () use ($user, $actor): void {
            foreach (['attendances' => 'recorded_by', 'awards' => 'recorded_by', 'remarks' => 'recorded_by', 'meetings' => 'opened_by'] as $table => $column) {
                DB::table($table)->where($column, $user->id)->update([$column => $actor->id]);
            }
            foreach (['remarks' => 'archived_by', 'complaints' => 'replied_by', 'absences' => 'reviewed_by', 'meetings' => 'closed_by'] as $table => $column) {
                DB::table($table)->where($column, $user->id)->update([$column => null]);
            }
            DB::table('sessions')->where('user_id', $user->id)->delete();
            $user->notifications()->delete();
            $user->pushSubscriptions()->delete();
            $user->delete();
        });
        if ($user->photo) {
            Storage::disk('public')->delete($user->photo);
        }

        return ['ok' => true];
    }

    public function norms(Request $request): Collection
    {
        return DB::table('norms')->when(! $request->user()->isAdministrator(), fn ($query) => $query->where('active', true))->orderBy('title')->get();
    }

    public function saveNorm(Request $request, ?int $norm = null): JsonResponse
    {
        $data = $request->validate(['title' => 'required|string|max:150', 'points' => 'required|integer|min:1|max:10', 'active' => 'required|boolean']);
        $data['updated_at'] = now();
        if ($norm !== null) {
            abort_unless(DB::table('norms')->where('id', $norm)->exists(), 404);
            DB::table('norms')->where('id', $norm)->update($data);
        } else {
            $norm = DB::table('norms')->insertGetId([...$data, 'created_at' => now()]);
        }

        return response()->json(DB::table('norms')->find($norm));
    }

    public function award(Request $request, User $user): JsonResponse
    {
        $data = $request->validate(['day' => 'required|date_format:Y-m-d|before_or_equal:today', 'norm_ids' => 'required|array|min:1|max:100', 'norm_ids.*' => 'required|integer|distinct']);

        return DB::transaction(function () use ($request, $user, $data): JsonResponse {
            $user = $this->presentMember($user, $data['day']);
            $norms = DB::table('norms')->whereIn('id', $data['norm_ids'])->where('active', true)->orderBy('id')->lockForUpdate()->get();
            abort_unless($norms->count() === count($data['norm_ids']), 422, 'Select active norms only.');
            $id = DB::table('awards')->insertGetId(['user_id' => $user->id, 'recorded_by' => $request->user()->id, 'day' => $data['day'], 'points' => $norms->sum('points'), 'created_at' => now(), 'updated_at' => now()]);
            DB::table('award_items')->insert($norms->map(fn ($norm): array => ['award_id' => $id, 'norm_id' => $norm->id, 'title' => $norm->title, 'points' => $norm->points])->all());
            ClubNotifier::send($user, new StarsAwarded((int) $norms->sum('points'), $norms->pluck('title')->all()));

            return response()->json(['id' => $id, 'points' => $norms->sum('points')], 201);
        }, 3);
    }

    public function remark(Request $request, User $user): JsonResponse
    {
        $data = $request->validate(['day' => 'required|date_format:Y-m-d|before_or_equal:today', 'body' => 'required|string|max:3000']);

        return DB::transaction(function () use ($request, $user, $data): JsonResponse {
            $user = $this->presentMember($user, $data['day']);
            DB::table('remarks')->insert(['user_id' => $user->id, 'recorded_by' => $request->user()->id, ...$data, 'created_at' => now()]);
            $count = DB::table('remarks')->where('user_id', $user->id)->whereNull('archived_at')->count();
            if ($count >= 3) {
                $user->update(['banned_at' => now()]);
            }

            return response()->json(['remark_count' => $count, 'banned' => $count >= 3], 201);
        }, 3);
    }

    private function presentMember(User $user, string $day): User
    {
        $user = User::lockForUpdate()->findOrFail($user->id);
        abort_unless($user->role === 'member' && $user->status === 'active' && ! $user->banned_at, 422, 'This member is not eligible.');
        abort_unless(DB::table('attendances')->where('user_id', $user->id)->where('day', $day)->exists(), 422, 'The member must be present on this day.');

        return $user;
    }

    public function reactivate(Request $request, User $user): array
    {
        return DB::transaction(function () use ($request, $user): array {
            $user = User::lockForUpdate()->findOrFail($user->id);
            abort_unless($user->banned_at, 422, 'This member is not banned.');
            DB::table('remarks')->where('user_id', $user->id)->whereNull('archived_at')->update(['archived_at' => now(), 'archived_by' => $request->user()->id]);
            $user->update(['banned_at' => null, 'status' => 'active']);

            return ['ok' => true];
        }, 3);
    }

    public function history(Request $request, User $user): array
    {
        abort_unless($request->user()->id === $user->id || in_array($request->user()->role, ['admin', 'super_admin', 'staff'], true), 403);
        $awards = DB::table('awards')->join('users', 'users.id', '=', 'awards.recorded_by')->where('awards.user_id', $user->id)->select('awards.*', 'users.name as author')->orderByDesc('awards.id')->get();
        $items = DB::table('award_items')->whereIn('award_id', $awards->pluck('id'))->get()->groupBy('award_id');
        foreach ($awards as $award) {
            $award->items = $items->get($award->id, collect());
        }

        $attendance = Absence::summaryFor($user);
        unset($attendance['meeting_days']);

        return ['attendance' => $attendance, 'awards' => $awards, 'remarks' => DB::table('remarks')->join('users', 'users.id', '=', 'remarks.recorded_by')->leftJoin('users as archivist', 'archivist.id', '=', 'remarks.archived_by')->where('remarks.user_id', $user->id)->select('remarks.*', 'users.name as author', 'archivist.name as archived_by_name')->orderByDesc('remarks.id')->get()];
    }

    public function complaints(Request $request): Collection
    {
        return DB::table('complaints')->join('users', 'users.id', '=', 'complaints.user_id')->leftJoin('events', 'events.id', '=', 'complaints.event_id')
            ->when(! in_array($request->user()->role, ['admin', 'super_admin', 'staff'], true), fn ($query) => $query->where('complaints.user_id', $request->user()->id))
            ->select('complaints.*', 'users.name as member_name', 'events.title as event_title')->orderByDesc('complaints.id')->get();
    }

    public function complain(Request $request): JsonResponse
    {
        $data = $request->validate(['subject' => 'required|string|max:150', 'body' => 'required|string|max:5000', 'event_id' => 'nullable|integer|exists:events,id']);
        if (! empty($data['event_id'])) {
            abort_unless(ClubEvent::visibleTo($request->user())->whereKey($data['event_id'])->exists(), 403);
        }
        $id = DB::table('complaints')->insertGetId([...$data, 'user_id' => $request->user()->id, 'created_at' => now(), 'updated_at' => now()]);
        ClubNotifier::send(ClubNotifier::staff(), new FeedbackReceived($request->user()->name, $data['subject']));

        return response()->json(['id' => $id], 201);
    }

    public function reply(Request $request, int $complaint): array
    {
        $data = $request->validate(['reply' => 'required|string|max:5000', 'status' => ['required', Rule::in(['open', 'resolved'])]]);
        $record = DB::table('complaints')->find($complaint);
        abort_unless($record, 404);
        DB::table('complaints')->where('id', $complaint)->update([...$data, 'replied_by' => $request->user()->id, 'updated_at' => now()]);
        $author = User::find($record->user_id);
        if ($author) {
            ClubNotifier::send($author, new FeedbackReplied($record->subject, $data['status'] === 'resolved'));
        }

        return ['ok' => true];
    }
}
