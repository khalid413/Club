<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->command->info('Use php artisan club:admin to create an administrator. For local sample data: php artisan db:seed --class=DemoSeeder');
    }
}
