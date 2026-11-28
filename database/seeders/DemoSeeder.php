<?php

namespace Database\Seeders;

use App\Models\ClubEvent;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new \RuntimeException('Demo data is only allowed in the local environment.');
        }
        $admin = User::firstOrCreate(['email' => 'admin@gather.test'], ['name' => 'Alex Morgan', 'phone' => '+212600000000', 'password' => 'GatherAdmin!2026', 'role' => 'admin', 'status' => 'active', 'qr_token' => (string) Str::uuid()]);
        $names = ['Khalid', 'Sara Bennani', 'Youssef Alami', 'Lina Mansouri', 'Omar Tazi', 'Nour El Fassi', 'Adam Berrada', 'Salma Chraibi', 'Mehdi Alaoui', 'Ines Ait Ali', 'Rania Benjelloun'];
        $members = [];
        foreach ($names as $i => $name) {
            $members[] = User::firstOrCreate(['email' => $i === 0 ? 'amine@example.com' : strtolower(explode(' ', $name)[0]).'@example.com'], ['name' => $name, 'phone' => '+2126000000'.str_pad($i + 1, 2, '0', STR_PAD_LEFT), 'password' => 'GatherMember!2026', 'status' => $i < 8 ? 'active' : 'pending', 'qr_token' => (string) Str::uuid(), 'created_at' => now()->subDays(30 + $i)]);
        }
        for ($day = 0; $day < 21; $day++) {
            foreach (array_slice($members, 0, 8) as $i => $member) {
                if (($day + $i) % 3 === 0) {
                    continue;
                }$date = now()->subDays($day)->startOfDay()->addHours(8)->addMinutes(12 + $i * 23);
                if ($day === 0 && $date->isFuture()) {
                    continue;
                }DB::table('attendances')->insertOrIgnore(['user_id' => $member->id, 'recorded_by' => $admin->id, 'day' => $date->toDateString(), 'checked_in_at' => $date]);
            }
        }
        $events = [['title' => 'Slow mornings, good company', 'description' => 'Start your weekend with fresh coffee, a shared breakfast, and a few new faces. Come as you are — we’ll save you a seat.', 'location' => 'The club lounge', 'starts_at' => now()->addDays(3)->setTime(10, 0), 'capacity' => 20], ['title' => 'A little outside, a lot together', 'description' => 'Step away from the everyday for a guided community walk. Fresh air, easy conversation, and a picnic at the finish. Bring comfortable shoes and your curiosity.', 'location' => 'Meeting point · Club entrance', 'starts_at' => now()->addDays(7)->setTime(9, 0), 'capacity' => 16], ['title' => 'Ideas worth sharing', 'description' => 'An open evening for curious minds. Share what you’re working on, meet fellow members, and leave with a little inspiration. Everyone is welcome.', 'location' => 'The workshop room', 'starts_at' => now()->addDays(12)->setTime(18, 30), 'capacity' => null]];
        foreach ($events as $i => $data) {
            $event = ClubEvent::firstOrCreate(['title' => $data['title']], $data);
            $event->bookings()->syncWithoutDetaching(array_map(fn ($m) => $m->id, array_slice($members, 0, $i === 0 ? 6 : 3)));
        }
        $this->command->info('Local demo ready. Admin: admin@gather.test / GatherAdmin!2026. Member: amine@example.com / GatherMember!2026.');
    }
}
