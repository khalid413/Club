<?php

namespace Database\Factories;

use App\Models\SubscriptionPayment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SubscriptionPayment>
 */
class SubscriptionPaymentFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->state(['role' => 'member', 'status' => 'active']),
            'amount' => fake()->randomElement([20, 50, 100]),
            'paid_on' => now()->toDateString(),
        ];
    }
}
