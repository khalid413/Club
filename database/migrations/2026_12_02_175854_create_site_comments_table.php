<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Guest comments on news articles, with the administrators' public reply.
     */
    public function up(): void
    {
        Schema::create('site_comments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('content_id')->constrained('site_contents')->cascadeOnDelete();
            $table->string('name', 80);
            $table->text('message');
            $table->boolean('visible')->default(true);
            $table->text('reply')->nullable();
            $table->timestamp('replied_at')->nullable();
            $table->timestamps();
            $table->index(['content_id', 'visible', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_comments');
    }
};
