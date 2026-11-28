<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('phone')->nullable()->unique();
            $t->string('photo')->nullable();
            $t->string('role')->default('member');
            $t->string('status')->default('pending');
            $t->uuid('qr_token')->nullable()->unique();
        });
        Schema::create('attendances', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('recorded_by')->constrained('users');
            $t->date('day');
            $t->timestamp('checked_in_at');
            $t->unique(['user_id', 'day']);
        });
        Schema::create('events', function (Blueprint $t) {
            $t->id();
            $t->string('title');
            $t->text('description');
            $t->string('cover')->nullable();
            $t->string('location')->nullable();
            $t->timestamp('starts_at');
            $t->unsignedInteger('capacity')->nullable();
            $t->timestamps();
        });
        foreach (['event_recipients', 'event_bookings'] as $name) {
            Schema::create($name, function (Blueprint $t) {
                $t->foreignId('event_id')->constrained()->cascadeOnDelete();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->primary(['event_id', 'user_id']);
            });
        }
    }

    public function down(): void
    {
        foreach (['event_bookings', 'event_recipients', 'events', 'attendances'] as $name) {
            Schema::dropIfExists($name);
        } Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['phone', 'photo', 'role', 'status', 'qr_token']));
    }
};
