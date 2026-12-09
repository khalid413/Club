<?php

namespace Tests\Feature;

use App\Models\Expense;
use App\Models\SubscriptionPayment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class FinanceTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role = 'member'): User
    {
        return User::factory()->create(['role' => $role, 'status' => 'active', 'qr_token' => (string) Str::uuid()]);
    }

    public function test_only_administrators_can_open_the_finance_pages(): void
    {
        $member = $this->account();

        foreach (['member', 'staff'] as $role) {
            $this->actingAs($this->account($role))->getJson('/api/admin/finance')->assertForbidden();
        }
        $this->actingAs($this->account('staff'))->postJson('/api/admin/finance/members/'.$member->id.'/payments', ['amount' => 50, 'paid_on' => now()->toDateString()])->assertForbidden();
        $this->actingAs($this->account('admin'))->getJson('/api/admin/finance')->assertOk();
        $this->assertDatabaseCount('subscription_payments', 0);
    }

    public function test_payments_are_added_to_the_member_and_to_the_club_total(): void
    {
        $admin = $this->account('admin');
        $member = $this->account();
        $staff = $this->account('staff');

        $this->actingAs($admin)->postJson('/api/admin/finance/members/'.$member->id.'/payments', ['amount' => 50, 'paid_on' => now()->toDateString(), 'note' => 'December'])->assertCreated();
        $this->postJson('/api/admin/finance/members/'.$member->id.'/payments', ['amount' => 25.5, 'paid_on' => now()->toDateString()])->assertCreated();
        $this->postJson('/api/admin/finance/members/'.$staff->id.'/payments', ['amount' => 100, 'paid_on' => now()->toDateString()])->assertCreated();

        $overview = $this->getJson('/api/admin/finance')->assertOk()->assertJsonPath('total_in', 175.5)->assertJsonPath('balance', 175.5);
        $row = collect($overview->json('people'))->firstWhere('id', $member->id);
        $this->assertSame(75.5, $row['paid']);
        $this->assertSame(2, $row['payments']);
        $this->assertEquals(100, collect($overview->json('people'))->firstWhere('id', $staff->id)['paid']);
        $this->getJson('/api/admin/finance/members/'.$member->id.'/payments')->assertJsonCount(2);
    }

    public function test_a_payment_needs_a_positive_amount_and_a_date_that_is_not_in_the_future(): void
    {
        $member = $this->account();
        $this->actingAs($this->account('admin'));

        $this->postJson('/api/admin/finance/members/'.$member->id.'/payments', ['amount' => 0, 'paid_on' => now()->toDateString()])->assertJsonValidationErrors('amount');
        $this->postJson('/api/admin/finance/members/'.$member->id.'/payments', ['amount' => -5, 'paid_on' => now()->toDateString()])->assertJsonValidationErrors('amount');
        $this->postJson('/api/admin/finance/members/'.$member->id.'/payments', ['amount' => 10, 'paid_on' => now()->addDay()->toDateString()])->assertJsonValidationErrors('paid_on');
        $this->assertDatabaseCount('subscription_payments', 0);
    }

    public function test_a_payment_can_be_corrected_or_removed(): void
    {
        $member = $this->account();
        $payment = SubscriptionPayment::factory()->create(['user_id' => $member->id, 'amount' => 50]);
        $this->actingAs($this->account('admin'));

        $this->patchJson('/api/admin/finance/payments/'.$payment->id, ['amount' => 60, 'paid_on' => now()->toDateString()])->assertOk()->assertJsonPath('amount', 60);
        $this->deleteJson('/api/admin/finance/payments/'.$payment->id)->assertNoContent();
        $this->getJson('/api/admin/finance')->assertJsonPath('total_in', 0);
    }

    public function test_an_expense_lowers_the_balance_and_gets_its_own_colour(): void
    {
        SubscriptionPayment::factory()->create(['amount' => 500]);
        $this->actingAs($this->account('admin'));

        $first = $this->postJson('/api/admin/finance/expenses', ['title' => 'Football', 'amount' => 50, 'spent_on' => now()->toDateString(), 'note' => 'Two balls'])->assertCreated()->json();
        $second = $this->postJson('/api/admin/finance/expenses', ['title' => 'Trip', 'amount' => 100, 'spent_on' => now()->toDateString()])->assertCreated()->json();

        $this->assertNotSame($first['color'], $second['color']);
        $this->getJson('/api/admin/finance')->assertJsonPath('total_in', 500)->assertJsonPath('total_out', 150)->assertJsonPath('balance', 350)->assertJsonCount(2, 'expenses');
    }

    public function test_an_expense_can_be_edited_and_deleted(): void
    {
        SubscriptionPayment::factory()->create(['amount' => 500]);
        $expense = Expense::factory()->create(['amount' => 50]);
        $this->actingAs($this->account('admin'));

        $this->patchJson('/api/admin/finance/expenses/'.$expense->id, ['title' => 'Renamed', 'amount' => 80, 'spent_on' => now()->toDateString()])->assertOk()->assertJsonPath('title', 'Renamed');
        $this->getJson('/api/admin/finance')->assertJsonPath('total_out', 80);
        $this->deleteExpense($expense);
        $this->getJson('/api/admin/finance')->assertJsonPath('total_out', 0)->assertJsonPath('balance', 500);
    }

    public function test_the_club_cannot_spend_more_than_it_has_received(): void
    {
        SubscriptionPayment::factory()->create(['amount' => 100]);
        $this->actingAs($this->account('admin'));

        $this->postJson('/api/admin/finance/expenses', ['title' => 'Too much', 'amount' => 100.01, 'spent_on' => now()->toDateString()])->assertStatus(422);
        $this->postJson('/api/admin/finance/expenses', ['title' => 'Everything', 'amount' => 100, 'spent_on' => now()->toDateString()])->assertCreated();
        $this->assertDatabaseCount('expenses', 1);
    }

    public function test_a_payment_cannot_be_removed_when_its_money_is_already_spent(): void
    {
        $payment = SubscriptionPayment::factory()->create(['amount' => 100]);
        Expense::factory()->create(['amount' => 80]);
        $this->actingAs($this->account('admin'));

        $this->deleteJson('/api/admin/finance/payments/'.$payment->id)->assertStatus(422);
        $this->patchJson('/api/admin/finance/payments/'.$payment->id, ['amount' => 70, 'paid_on' => now()->toDateString()])->assertStatus(422);
        $this->patchJson('/api/admin/finance/payments/'.$payment->id, ['amount' => 90, 'paid_on' => now()->toDateString()])->assertOk();
    }

    private function deleteExpense(Expense $expense): void
    {
        $this->deleteJson('/api/admin/finance/expenses/'.$expense->id)->assertNoContent();
    }
}
