<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PublicSiteSeeder extends Seeder
{
    public function run(): void
    {
        $records = json_decode(file_get_contents(database_path('seeders/site-content.json')), true, 512, JSON_THROW_ON_ERROR);
        $about = DB::table('site_contents')->where('kind', 'page')->where('slug', 'about')->value('translations');
        $translations = $about ? json_decode($about, true) : collect($records)->firstWhere('slug', 'about')['translations'];
        foreach (['mission', 'vision', 'values', 'team'] as $position => $slug) {
            $sections = [];
            foreach (['fr', 'ar', 'en'] as $locale) {
                $paragraph = explode("\n\n", $translations[$locale]['body'] ?? '')[$position] ?? '';
                $parts = explode("\n", $paragraph, 2);
                $sections[$locale] = ['title' => $parts[0] ?: ucfirst($slug), 'summary' => $parts[1] ?? '', 'body' => ''];
            }
            $records[] = ['kind' => 'about-section', 'slug' => $slug, 'translations' => $sections, 'published' => true, 'position' => $position];
        }
        foreach ($records as $record) {
            if (DB::table('site_contents')->where('kind', $record['kind'])->where('slug', $record['slug'])->exists()) {
                continue;
            }
            $record['translations'] = json_encode($record['translations'], JSON_UNESCAPED_UNICODE);
            $id = DB::table('site_contents')->insertGetId([...$record, 'created_at' => now(), 'updated_at' => now()]);
            if ($record['kind'] === 'album') {
                foreach (glob(public_path('images/club/*.jpg')) as $position => $photo) {
                    DB::table('site_photos')->insert(['content_id' => $id, 'path' => 'reference/'.basename($photo), 'captions' => json_encode(['fr' => 'Rencontre du Club Élite des Jeunes', 'ar' => 'لقاء نادي نخبة الشباب', 'en' => 'Club Élite des Jeunes gathering'], JSON_UNESCAPED_UNICODE), 'position' => $position, 'created_at' => now(), 'updated_at' => now()]);
                }
            }
        }
    }
}
