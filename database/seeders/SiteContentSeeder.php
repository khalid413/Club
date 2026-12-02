<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Moves the programmes and the photo album that used to be fixed in the website code
 * into the database, so that administrators can edit them. The records live in
 * `data/site-content.json`. It is safe to run twice: an item that already exists
 * is left untouched.
 */
class SiteContentSeeder extends Seeder
{
    public function run(): void
    {
        $records = json_decode(file_get_contents(__DIR__.'/data/site-content.json'), true, 512, JSON_THROW_ON_ERROR);
        foreach ($records as $record) {
            if (DB::table('site_contents')->where('kind', $record['kind'])->where('slug', $record['slug'])->exists()) {
                continue;
            }
            $id = DB::table('site_contents')->insertGetId([
                'kind' => $record['kind'],
                'slug' => $record['slug'],
                'translations' => json_encode($record['translations'], JSON_UNESCAPED_UNICODE),
                'cover' => $record['cover'] ?? null,
                'published' => true,
                'position' => $record['position'] ?? 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            foreach (array_values($record['photos'] ?? []) as $order => $photo) {
                DB::table('site_photos')->insert([
                    'content_id' => $id,
                    'path' => 'reference/'.basename($photo['url']),
                    'captions' => json_encode($photo['captions'], JSON_UNESCAPED_UNICODE),
                    'position' => $order,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }
}
