<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Welcomes a newly approved member and gives them the login and first password.
 */
class MembershipApproved extends Mailable
{
    public function __construct(public User $member, public string $temporaryPassword) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Bienvenue au club · مرحباً بك في النادي · Welcome to the club');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.membership-approved', with: ['loginUrl' => url('/space')]);
    }
}
