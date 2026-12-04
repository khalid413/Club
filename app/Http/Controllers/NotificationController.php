<?php

namespace App\Http\Controllers;

use App\Notifications\ClubNotifier;
use App\Notifications\TestNotification;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NotificationController extends Controller
{
    /**
     * The latest unread notifications (read ones disappear), the unread count and the key browsers need to subscribe to push.
     *
     * @return array{notifications: mixed, unread: int, push_key: ?string}
     */
    public function index(Request $request): array
    {
        $user = $request->user();

        return [
            'notifications' => $user->unreadNotifications()->limit(40)->get(['id', 'type', 'data', 'read_at', 'created_at']),
            'unread' => $user->unreadNotifications()->count(),
            'push_key' => config('webpush.vapid.public_key'),
        ];
    }

    /**
     * Marks one notification, or all of them when no id is given, as read.
     *
     * @return array{unread: int}
     */
    public function read(Request $request): array
    {
        $data = $request->validate(['id' => 'nullable|uuid']);
        $request->user()->unreadNotifications()
            ->when($data['id'] ?? null, fn ($query, string $id) => $query->whereKey($id))
            ->update(['read_at' => now()]);

        return ['unread' => $request->user()->unreadNotifications()->count()];
    }

    /**
     * Registers this device for push messages, in the language the member is using.
     *
     * @return array{ok: bool}
     */
    public function subscribe(Request $request): array
    {
        $data = $request->validate([
            'endpoint' => 'required|url:https|max:500',
            'keys.p256dh' => 'required|string|max:255',
            'keys.auth' => 'required|string|max:255',
            'content_encoding' => ['nullable', Rule::in(['aesgcm', 'aes128gcm'])],
            'locale' => ['required', Rule::in(['fr', 'ar', 'en'])],
        ]);
        $user = $request->user();
        $user->updatePushSubscription($data['endpoint'], $data['keys']['p256dh'], $data['keys']['auth'], $data['content_encoding'] ?? 'aes128gcm');
        $user->update(['locale' => $data['locale']]);

        return ['ok' => true];
    }

    /**
     * Sends the member a test notification, so they can check that this device receives them.
     *
     * @return array{ok: bool, devices: int}
     */
    public function test(Request $request): array
    {
        $user = $request->user();
        ClubNotifier::send($user, new TestNotification);

        return ['ok' => true, 'devices' => $user->pushSubscriptions()->count()];
    }

    /**
     * Stops push messages on this device, for example before signing out.
     *
     * @return array{ok: bool}
     */
    public function unsubscribe(Request $request): array
    {
        $data = $request->validate(['endpoint' => 'required|string|max:500']);
        $request->user()->deletePushSubscription($data['endpoint']);

        return ['ok' => true];
    }
}
