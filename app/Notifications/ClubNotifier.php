<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Support\Collection;
use Throwable;

use function Illuminate\Support\defer;

/**
 * Sends club notifications after the HTTP response, so a slow or failing push service
 * never delays or breaks the action that triggered it.
 */
class ClubNotifier
{
    /**
     * @param  User|iterable<User>  $users
     */
    public static function send(User|iterable $users, ClubNotification $notification): void
    {
        $recipients = $users instanceof User ? collect([$users]) : collect($users);
        if ($recipients->isEmpty()) {
            return;
        }
        defer(fn () => self::deliver($recipients, $notification));
    }

    /**
     * Notifies each person separately: the bell entry is saved first, and a push failure
     * for one device is reported without stopping the others.
     *
     * @param  Collection<int, User>  $recipients
     */
    public static function deliver(Collection $recipients, ClubNotification $notification): void
    {
        foreach ($recipients as $recipient) {
            try {
                $recipient->notify(clone $notification);
            } catch (Throwable $exception) {
                report($exception);
            }
        }
    }

    /**
     * Active administrators who handle membership requests and feedback.
     *
     * @return Collection<int, User>
     */
    public static function administrators(): Collection
    {
        return User::whereIn('role', User::ADMIN_ROLES)->where('status', 'active')->whereNull('banned_at')->get();
    }

    /**
     * Active administrators and staff, who run meetings and review absences.
     *
     * @return Collection<int, User>
     */
    public static function staff(): Collection
    {
        return User::whereIn('role', ['admin', 'super_admin', 'staff'])->where('status', 'active')->whereNull('banned_at')->get();
    }
}
