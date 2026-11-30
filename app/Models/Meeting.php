<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class Meeting extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['closed_at' => 'datetime'];
    }

    public function closer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }

    /**
     * Members expected at this meeting: active, not banned, and already registered that day.
     */
    public function expectedMembers(): Collection
    {
        return User::where('role', 'member')->where('status', 'active')->whereNull('banned_at')
            ->whereDate('created_at', '<=', $this->day)
            ->get();
    }

    /**
     * Closes the meeting and records an unjustified absence for every expected member who did not
     * check in, keeping absences already announced or justified.
     *
     * @return Collection<int, User> Members who received a new unjustified absence.
     */
    public function close(User $staff): Collection
    {
        return DB::transaction(function () use ($staff): Collection {
            $day = $this->day;
            $present = DB::table('attendances')->where('day', $day)->pluck('user_id');
            $recorded = Absence::where('day', $day)->pluck('user_id');
            $missing = $this->expectedMembers()->reject(fn (User $member): bool => $present->contains($member->id) || $recorded->contains($member->id));
            foreach ($missing as $member) {
                Absence::create(['user_id' => $member->id, 'day' => $day, 'status' => Absence::UNEXCUSED]);
            }
            $this->update(['closed_at' => now(), 'closed_by' => $staff->id]);

            return $missing->values();
        });
    }
}
