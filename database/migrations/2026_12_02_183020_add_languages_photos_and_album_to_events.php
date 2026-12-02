<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Events get their texts in Arabic and English (the French title and description stay in
     * their own columns), a photo gallery and an optional link to a photo album.
     */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->json('translations')->nullable()->after('description');
            $table->foreignId('album_id')->nullable()->after('cover')->constrained('site_contents')->nullOnDelete();
        });
        Schema::create('event_photos', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('path');
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_photos');
        Schema::table('events', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('album_id');
            $table->dropColumn('translations');
        });
    }
};
