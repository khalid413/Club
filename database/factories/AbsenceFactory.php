<?php

namespace Database\Factories;

use App\Models\Absence;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Absence>
 */
class AbsenceFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->state(['role' => 'member', 'status' => 'active']),
            'day' => now()->toDateString(),
            'status' => Absence::UNEXCUSED,
        ];
    }

    public function pending(string $reason = 'illness'): static
    {
        return $this->state(['status' => Absence::PENDING, 'reason' => $reason, 'member_note' => fake()->sentence()]);
    }
}
