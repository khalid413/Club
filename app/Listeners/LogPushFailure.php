<?php

namespace App\Listeners;

use Illuminate\Support\Facades\Log;
use NotificationChannels\WebPush\Events\NotificationFailed;

/**
 * Push services answer with an error when a message cannot be delivered (wrong VAPID keys,
 * rejected payload, expired device). Without this the failure is silent, so it is written to the log.
 */
class LogPushFailure
{
    public function handle(NotificationFailed $event): void
    {
        Log::warning('Push notification not delivered.', [
            'user_id' => $event->subscription->subscribable_id,
            'reason' => $event->report->getReason(),
            'status' => $event->report->getResponse()?->getStatusCode(),
            'expired' => $event->report->isSubscriptionExpired(),
        ]);
    }
}
