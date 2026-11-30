<?php

namespace Database\Factories;

use App\Models\Meeting;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Meeting>
 */
class MeetingFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'day' => now()->toDateString(),
            'opened_by' => User::factory()->state(['role' => 'staff', 'status' => 'active']),
        ];
    }

    public function closed(): static
    {
        return $this->state(fn (array $attributes): array => ['closed_at' => now(), 'closed_by' => $attributes['opened_by']]);
    }
}
