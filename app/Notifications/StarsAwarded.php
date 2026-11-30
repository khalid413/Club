<?php

namespace App\Notifications;

class StarsAwarded extends ClubNotification
{
    /**
     * @param  array<int, string>  $norms  Titles of the norms that earned the star.
     */
    public function __construct(public int $points, public array $norms) {}

    public function kind(): string
    {
        return 'award.received';
    }

    public function page(): string
    {
        return 'profile';
    }

    protected function text(string $locale): array
    {
        $reasons = implode(', ', $this->norms);

        return [
            'title' => ['fr' => 'Tu as reçu une étoile', 'ar' => 'حصلت على نجمة', 'en' => 'You received a star'][$locale],
            'body' => ['fr' => "+{$this->points} points · {$reasons}", 'ar' => "+{$this->points} نقطة · {$reasons}", 'en' => "+{$this->points} points · {$reasons}"][$locale],
        ];
    }
}
