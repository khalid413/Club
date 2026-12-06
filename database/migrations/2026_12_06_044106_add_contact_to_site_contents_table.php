<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Team members can show an email address and a phone number on the public site.
     */
    public function up(): void
    {
        Schema::table('site_contents', function (Blueprint $table): void {
            $table->string('contact_email', 150)->nullable()->after('cover');
            $table->string('contact_phone', 30)->nullable()->after('contact_email');
        });
    }

    public function down(): void
    {
        Schema::table('site_contents', function (Blueprint $table): void {
            $table->dropColumn(['contact_email', 'contact_phone']);
        });
    }
};
