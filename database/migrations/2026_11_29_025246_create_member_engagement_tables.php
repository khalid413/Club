<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->timestamp('banned_at')->nullable();
        });
        Schema::create('norms', function (Blueprint $table): void {
            $table->id();
            $table->string('title', 150);
            $table->unsignedTinyInteger('points');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });
        Schema::create('awards', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('recorded_by')->constrained('users');
            $table->date('day');
            $table->unsignedInteger('points');
            $table->timestamps();
            $table->index(['user_id', 'day']);
        });
        Schema::create('award_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('award_id')->constrained()->cascadeOnDelete();
            $table->foreignId('norm_id')->constrained();
            $table->string('title', 150);
            $table->unsignedTinyInteger('points');
            $table->unique(['award_id', 'norm_id']);
        });
        Schema::create('remarks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('recorded_by')->constrained('users');
            $table->date('day');
            $table->text('body');
            $table->timestamp('created_at');
            $table->timestamp('archived_at')->nullable();
            $table->foreignId('archived_by')->nullable()->constrained('users');
            $table->index(['user_id', 'archived_at']);
        });
        Schema::create('complaints', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->string('subject', 150);
            $table->text('body');
            $table->string('status')->default('open');
            $table->text('reply')->nullable();
            $table->foreignId('replied_by')->nullable()->constrained('users');
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        foreach (['complaints', 'remarks', 'award_items', 'awards', 'norms'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('banned_at');
        });
    }
};
