<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_contents', function (Blueprint $table): void {
            $table->id();
            $table->string('kind', 30);
            $table->string('slug', 150);
            $table->json('translations');
            $table->string('cover')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('published')->default(false);
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
            $table->unique(['kind', 'slug']);
            $table->index(['published', 'kind', 'position']);
        });
        Schema::create('site_photos', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('content_id')->constrained('site_contents')->cascadeOnDelete();
            $table->string('path');
            $table->json('captions');
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });
        Schema::create('site_settings', function (Blueprint $table): void {
            $table->string('key')->primary();
            $table->json('value');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_photos');
        Schema::dropIfExists('site_settings');
        Schema::dropIfExists('site_contents');
    }
};
