<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Expense extends Model
{
    use HasFactory;

    /**
     * Distinct colours handed out in turn, so every expense is easy to tell apart in the chart.
     *
     * @var list<string>
     */
    public const PALETTE = ['#e4572e', '#17bebb', '#ffc914', '#76b041', '#7b2cbf', '#f28482', '#2e86ab', '#f26419', '#8d99ae', '#b5179e'];

    protected $guarded = ['id'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['amount' => 'float', 'spent_on' => 'date:Y-m-d'];
    }

    /**
     * The colour for the next expense: the least used palette colour, so a new expense never repeats one while others are free.
     */
    public static function nextColor(): string
    {
        $used = self::pluck('color')->countBy();

        return collect(self::PALETTE)->sortBy(fn (string $color): int => $used[$color] ?? 0)->first();
    }
}
