<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Comments are written by members: the account is kept so the club knows who wrote what.
     * The comment stays, under the same name, if the account is later deleted.
     */
    public function up(): void
    {
        Schema::table('site_comments', function (Blueprint $table): void {
            $table->foreignId('user_id')->nullable()->after('content_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('site_comments', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('user_id');
        });
    }
};
