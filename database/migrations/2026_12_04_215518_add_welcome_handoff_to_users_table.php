<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The applicant's private claim code (stored hashed) and the encrypted first password
     * waiting to be handed to that applicant's browser once, before it expires.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('claim_hash', 64)->nullable();
            $table->text('welcome_password')->nullable();
            $table->timestamp('welcome_password_expires_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['claim_hash', 'welcome_password', 'welcome_password_expires_at']);
        });
    }
};
