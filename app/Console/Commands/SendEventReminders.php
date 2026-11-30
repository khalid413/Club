<?php

namespace App\Console\Commands;

use App\Models\ClubEvent;
use App\Models\User;
use App\Notifications\ClubNotifier;
use App\Notifications\EventReminder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('club:send-event-reminders')]
#[Description('Remind booked and invited members about the events happening tomorrow')]
class SendEventReminders extends Command
{
    public function handle(): int
    {
        $tomorrow = now(config('app.timezone'))->addDay();
        $events = ClubEvent::whereNull('reminder_sent_at')
            ->whereBetween('starts_at', [$tomorrow->copy()->startOfDay(), $tomorrow->copy()->endOfDay()])
            ->get();
        $sent = 0;
        foreach ($events as $event) {
            $claimed = DB::table('events')->where('id', $event->id)->whereNull('reminder_sent_at')->update(['reminder_sent_at' => now()]);
            if (! $claimed) {
                continue;
            }
            $audience = User::where('status', 'active')->whereNull('banned_at')
                ->where(fn ($query) => $query
                    ->whereIn('id', DB::table('event_bookings')->where('event_id', $event->id)->select('user_id'))
                    ->orWhereIn('id', DB::table('event_recipients')->where('event_id', $event->id)->select('user_id')))
                ->get();
            ClubNotifier::deliver($audience, new EventReminder($event));
            $sent += $audience->count();
        }
        $this->info("Reminders sent: {$sent}.");

        return self::SUCCESS;
    }
}
