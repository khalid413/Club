<?php

namespace App\Http\Controllers;

use App\Models\Expense;
use App\Models\SubscriptionPayment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class FinanceController extends Controller
{
    /**
     * Everyone who can give money to the club with what they paid in total, the expenses and the club's balance.
     *
     * @return array{people: Collection<int, array<string, mixed>>, expenses: Collection<int, Expense>, total_in: float, total_out: float, balance: float}
     */
    public function overview(): array
    {
        $totals = SubscriptionPayment::query()->selectRaw('user_id, SUM(amount) as paid, COUNT(*) as payments, MAX(paid_on) as last_paid_on')->groupBy('user_id')->get()->keyBy('user_id');
        $people = User::query()->whereNotIn('status', ['pending', 'rejected'])->orderBy('name')->get(['id', 'name', 'email', 'photo', 'role', 'status'])
            ->map(fn (User $user): array => [
                ...$user->only(['id', 'name', 'email', 'photo', 'role', 'status']),
                'paid' => (float) ($totals[$user->id]->paid ?? 0),
                'payments' => (int) ($totals[$user->id]->payments ?? 0),
                'last_paid_on' => $totals[$user->id]->last_paid_on ?? null,
            ])->values();
        $expenses = Expense::orderByDesc('spent_on')->orderByDesc('id')->get();
        $totalIn = round((float) SubscriptionPayment::sum('amount'), 2);
        $totalOut = round((float) $expenses->sum('amount'), 2);

        return ['people' => $people, 'expenses' => $expenses, 'total_in' => $totalIn, 'total_out' => $totalOut, 'balance' => round($totalIn - $totalOut, 2)];
    }

    /**
     * @return Collection<int, SubscriptionPayment>
     */
    public function payments(User $user): Collection
    {
        return SubscriptionPayment::where('user_id', $user->id)->orderByDesc('paid_on')->orderByDesc('id')->get();
    }

    public function addPayment(Request $request, User $user): JsonResponse
    {
        abort_if(in_array($user->status, ['pending', 'rejected'], true), 422, 'This account is not an active member.');
        $payment = SubscriptionPayment::create([...$this->validatedPayment($request), 'user_id' => $user->id, 'recorded_by' => $request->user()->id]);

        return response()->json($payment, 201);
    }

    public function updatePayment(Request $request, SubscriptionPayment $payment): SubscriptionPayment
    {
        $data = $this->validatedPayment($request);
        DB::transaction(function () use ($data, $payment): void {
            $this->ensureExpensesStayCovered((float) $data['amount'] - $payment->amount);
            $payment->update($data);
        });

        return $payment->fresh();
    }

    public function deletePayment(SubscriptionPayment $payment): JsonResponse
    {
        DB::transaction(function () use ($payment): void {
            $this->ensureExpensesStayCovered(-$payment->amount);
            $payment->delete();
        });

        return response()->json(null, 204);
    }

    /**
     * An expense cannot exceed the money the club has left.
     */
    public function addExpense(Request $request): JsonResponse
    {
        $data = $this->validatedExpense($request);
        $expense = DB::transaction(function () use ($data, $request): Expense {
            $this->ensureCovered((float) $data['amount']);

            return Expense::create([...$data, 'color' => Expense::nextColor(), 'recorded_by' => $request->user()->id]);
        });

        return response()->json($expense, 201);
    }

    public function updateExpense(Request $request, Expense $expense): Expense
    {
        $data = $this->validatedExpense($request);
        DB::transaction(function () use ($data, $expense): void {
            $this->ensureCovered((float) $data['amount'], $expense);
            $expense->update($data);
        });

        return $expense->fresh();
    }

    public function deleteExpense(Expense $expense): JsonResponse
    {
        $expense->delete();

        return response()->json(null, 204);
    }

    /**
     * Refuses an expense larger than what is left once the other expenses are paid.
     */
    private function ensureCovered(float $amount, ?Expense $editing = null): void
    {
        $available = (float) SubscriptionPayment::sum('amount') - (float) Expense::when($editing, fn ($query) => $query->whereKeyNot($editing->id))->sum('amount');
        abort_if(round($amount, 2) > round($available, 2), 422, 'The club does not have enough money for this expense.');
    }

    /**
     * Refuses a payment change that would leave the club with less money than it already spent.
     */
    private function ensureExpensesStayCovered(float $change): void
    {
        $left = (float) SubscriptionPayment::sum('amount') + $change - (float) Expense::sum('amount');
        abort_if(round($left, 2) < 0, 422, 'The club has already spent this money: remove or lower an expense first.');
    }

    /**
     * @return array{amount: numeric-string|float|int, paid_on: string, note: string|null}
     */
    private function validatedPayment(Request $request): array
    {
        return $request->validate([
            'amount' => 'required|numeric|gt:0|max:1000000',
            'paid_on' => 'required|date_format:Y-m-d|before_or_equal:today',
            'note' => 'nullable|string|max:200',
        ]);
    }

    /**
     * @return array{title: string, amount: numeric-string|float|int, spent_on: string, note: string|null}
     */
    private function validatedExpense(Request $request): array
    {
        return $request->validate([
            'title' => 'required|string|max:150',
            'amount' => 'required|numeric|gt:0|max:1000000',
            'spent_on' => 'required|date_format:Y-m-d|before_or_equal:today',
            'note' => 'nullable|string|max:1000',
        ]);
    }
}
