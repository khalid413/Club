<?php

use Database\Seeders\SiteContentSeeder;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * The programmes and the photo album were fixed in the website code. They are now
     * stored in the database so that administrators can edit them. Tests start from an
     * empty website, so nothing is imported while they run.
     */
    public function up(): void
    {
        if (! app()->runningUnitTests()) {
            (new SiteContentSeeder)->run();
        }
    }

    public function down(): void
    {
        // The imported content is the club's own data: it is kept when rolling back.
    }
};
