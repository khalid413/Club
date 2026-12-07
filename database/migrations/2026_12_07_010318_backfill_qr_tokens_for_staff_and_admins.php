<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Staff and administrators now check in with a personal QR pass like members, so every
     * account that has none yet receives one.
     */
    public function up(): void
    {
        DB::table('users')->whereNull('qr_token')->orderBy('id')->each(function (object $user): void {
            DB::table('users')->where('id', $user->id)->update(['qr_token' => (string) Str::uuid()]);
        });
    }

    public function down(): void
    {
        // The tokens stay: removing them would lock the accounts out of the pass again.
    }
};
