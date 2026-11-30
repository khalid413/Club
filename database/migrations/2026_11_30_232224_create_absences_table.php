<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One absence per member and day. A member can announce an absence before the meeting exists,
 * so the row is keyed by day rather than by meeting.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('absences', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->string('status', 20)->default('unexcused');
            $table->string('reason', 20)->nullable();
            $table->string('reason_text', 300)->nullable();
            $table->text('member_note')->nullable();
            $table->text('staff_note')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users');
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'day']);
            $table->index(['day', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('absences');
    }
};
