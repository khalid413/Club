<?php

namespace App\Notifications;

use Carbon\CarbonInterface;
use Illuminate\Notifications\Notification;
use NotificationChannels\WebPush\WebPushChannel;
use NotificationChannels\WebPush\WebPushMessage;

/**
 * A club notification stored in the bell panel and pushed to the member's devices.
 *
 * Every notification carries its text in French, Arabic and English so the app can show
 * the language currently selected, and push messages use the member's last chosen language.
 */
abstract class ClubNotification extends Notification
{
    public const LOCALES = ['fr', 'ar', 'en'];

    /**
     * Short machine name stored in the notifications table, for example "event.published".
     */
    abstract public function kind(): string;

    /**
     * Page of the member space that opens when the notification is tapped.
     */
    abstract public function page(): string;

    /**
     * @return array{title: string, body: string}
     */
    abstract protected function text(string $locale): array;

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database', WebPushChannel::class];
    }

    public function databaseType(object $notifiable): string
    {
        return $this->kind();
    }

    /**
     * @return array{texts: array<string, array{title: string, body: string}>, page: string}
     */
    public function toArray(object $notifiable): array
    {
        return [
            'texts' => collect(self::LOCALES)->mapWithKeys(fn (string $locale): array => [$locale => $this->text($locale)])->all(),
            'page' => $this->page(),
        ];
    }

    public function toWebPush(object $notifiable, Notification $notification): WebPushMessage
    {
        $locale = in_array($notifiable->locale ?? null, self::LOCALES, true) ? $notifiable->locale : 'fr';
        $text = $this->text($locale);

        return (new WebPushMessage)
            ->title($text['title'])
            ->body($text['body'])
            ->icon('/app-icons/club-192.png')
            ->badge('/app-icons/club-192.png')
            ->lang($locale)
            ->dir($locale === 'ar' ? 'rtl' : 'ltr')
            ->tag($this->kind().'-'.$this->id)
            ->data(['url' => '/space?page='.$this->page().'&lang='.$locale, 'unread' => $notifiable->unreadNotifications()->count()])
            ->options(['TTL' => 86400, 'urgency' => 'high']);
    }

    /**
     * Formats a club date in the reader's language, in club time.
     */
    protected function clubDate(CarbonInterface $date, string $locale, string $format): string
    {
        return $date->copy()->timezone(config('app.timezone'))->locale(['fr' => 'fr', 'ar' => 'ar_MA', 'en' => 'en_GB'][$locale])->isoFormat($format);
    }
}
