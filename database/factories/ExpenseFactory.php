<?php

namespace Database\Factories;

use App\Models\Expense;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Expense>
 */
class ExpenseFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'title' => fake()->words(2, true),
            'amount' => fake()->randomElement([30, 50, 120]),
            'spent_on' => now()->toDateString(),
            'color' => fake()->randomElement(Expense::PALETTE),
        ];
    }
}
