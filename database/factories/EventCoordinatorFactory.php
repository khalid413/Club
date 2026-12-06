<?php

namespace Database\Factories;

use App\Models\EventCoordinator;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventCoordinator>
 */
class EventCoordinatorFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'translations' => ['fr' => ['role' => 'Coordinateur', 'description' => fake()->sentence()]],
            'email' => fake()->safeEmail(),
            'phone' => '+212 6 12 34 56 78',
            'position' => 0,
        ];
    }
}
