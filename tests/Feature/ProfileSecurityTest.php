<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\PasswordChanged;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProfileSecurityTest extends TestCase
{
    use RefreshDatabase;

    private function member(array $attributes = []): User
    {
        return User::factory()->create(['phone' => '+212'.random_int(600000000, 699999999), 'status' => 'active', 'qr_token' => (string) Str::uuid(), 'password' => 'GivenPassword1', ...$attributes]);
    }

    public function test_a_new_member_has_not_changed_the_password_yet(): void
    {
        $member = $this->member();
        $this->actingAs($member)->getJson('/api/me')->assertOk()->assertJsonPath('user.password_changed_at', null);
    }

    public function test_changing_the_password_needs_the_current_one_and_notifies_the_member(): void
    {
        Notification::fake();
        $member = $this->member();
        $this->actingAs($member);

        $this->putJson('/api/profile/password', ['current_password' => 'wrong-password', 'password' => 'BrandNewPass9', 'password_confirmation' => 'BrandNewPass9'])->assertStatus(422);
        $this->putJson('/api/profile/password', ['current_password' => 'GivenPassword1', 'password' => 'BrandNewPass9', 'password_confirmation' => 'different'])->assertStatus(422);
        $this->putJson('/api/profile/password', ['current_password' => 'GivenPassword1', 'password' => 'GivenPassword1', 'password_confirmation' => 'GivenPassword1'])->assertStatus(422);
        $this->assertNull($member->fresh()->password_changed_at);

        $this->putJson('/api/profile/password', ['current_password' => 'GivenPassword1', 'password' => 'BrandNewPass9', 'password_confirmation' => 'BrandNewPass9'])->assertOk()->assertJsonPath('id', $member->id);
        $this->assertNotNull($member->fresh()->password_changed_at);
        Notification::assertSentTo($member, PasswordChanged::class);

        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['login' => $member->email, 'password' => 'GivenPassword1'])->assertStatus(422);
        $this->postJson('/api/login', ['login' => $member->email, 'password' => 'BrandNewPass9'])->assertOk();
    }

    public function test_an_administrator_resetting_a_password_asks_for_a_new_change(): void
    {
        $member = $this->member(['password_changed_at' => now()]);
        $this->actingAs($this->member(['role' => 'admin']))->patchJson('/api/admin/users/'.$member->id, ['password' => 'ResetByAdmin1'])->assertOk();
        $this->assertNull($member->fresh()->password_changed_at);
    }

    public function test_a_member_updates_their_photo_and_contact_details(): void
    {
        Storage::fake('public');
        $member = $this->member(['photo' => UploadedFile::fake()->image('old.jpg')->store('members', 'public')]);
        $other = $this->member();
        $old = $member->photo;
        $this->actingAs($member);

        $this->postJson('/api/profile', ['email' => $other->email])->assertStatus(422)->assertJsonValidationErrors('email');
        $this->postJson('/api/profile', ['phone' => '12'])->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->postJson('/api/profile', ['name' => 'Renamed Member', 'email' => 'renamed@example.com', 'photo' => UploadedFile::fake()->image('new.jpg')])->assertOk();

        $member->refresh();
        $this->assertSame('Renamed Member', $member->name);
        $this->assertSame('renamed@example.com', $member->email);
        $this->assertNotSame($old, $member->photo);
        Storage::disk('public')->assertMissing($old);
        Storage::disk('public')->assertExists($member->photo);
    }

    public function test_registration_requires_a_photo(): void
    {
        $this->postJson('/api/register', ['name' => 'No Photo', 'email' => 'nophoto@example.com', 'phone' => '+212611111112'])->assertStatus(422)->assertJsonValidationErrors('photo');
    }
}
