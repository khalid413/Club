<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Super administrator code
    |--------------------------------------------------------------------------
    |
    | Nobody can be promoted to super administrator without typing this code.
    | Set it in the server's .env file; when it is empty the promotion is refused.
    |
    */

    'super_admin_code' => env('SUPER_ADMIN_CODE'),

];
