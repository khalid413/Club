<?php

namespace App\Http\Controllers;

use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Guest comments on news articles, and the replies administrators publish under them.
 */
class SiteCommentController extends Controller
{
    /**
     * A comment as visitors see it: no personal data other than the name they chose.
     *
     * @return array{id: int, name: string, message: string, created_at: string, reply: ?string, replied_at: ?string}
     */
    private function publicShape(object $comment): array
    {
        return [
            'id' => $comment->id,
            'name' => $comment->name,
            'message' => $comment->message,
            'created_at' => Carbon::parse($comment->created_at)->toIso8601String(),
            'reply' => $comment->reply,
            'replied_at' => $comment->replied_at ? Carbon::parse($comment->replied_at)->toIso8601String() : null,
        ];
    }

    private function publishedArticle(string $slug): object
    {
        $article = DB::table('site_contents')->where('kind', 'news')->where('slug', $slug)->where('published', true)->first();
        abort_unless($article, 404);

        return $article;
    }

    /**
     * The visible comments of a published article, oldest first.
     */
    public function index(string $slug): array
    {
        $article = $this->publishedArticle($slug);

        return ['comments' => DB::table('site_comments')->where('content_id', $article->id)->where('visible', true)->orderBy('created_at')->orderBy('id')->get()->map(fn (object $comment): array => $this->publicShape($comment))->all()];
    }

    /**
     * Adds a comment from a signed-in member, under the name of their account.
     * The route is rate limited and banned members cannot comment.
     */
    public function store(Request $request, string $slug): JsonResponse
    {
        $article = $this->publishedArticle($slug);
        $member = $request->user();
        abort_if($member->banned_at !== null, 403);
        $data = $request->validate(['message' => 'required|string|min:3|max:1500']);
        $id = DB::table('site_comments')->insertGetId([
            'content_id' => $article->id,
            'user_id' => $member->id,
            'name' => Str::limit(trim(preg_replace('/\s+/', ' ', $member->name)), 80, ''),
            'message' => trim($data['message']),
            'visible' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['comment' => $this->publicShape(DB::table('site_comments')->find($id))], 201);
    }

    /**
     * Every comment of an article, hidden ones included, for the administrators.
     */
    public function adminIndex(int $content): array
    {
        abort_unless(DB::table('site_contents')->where('kind', 'news')->where('id', $content)->exists(), 404);

        return ['comments' => DB::table('site_comments')->where('content_id', $content)->orderByDesc('created_at')->orderByDesc('id')->get()->map(fn (object $comment): array => [...$this->publicShape($comment), 'visible' => (bool) $comment->visible])->all()];
    }

    /**
     * Writes, changes or removes the public reply of a comment, and shows or hides the comment.
     */
    public function update(Request $request, int $comment): array
    {
        $existing = DB::table('site_comments')->find($comment);
        abort_unless($existing, 404);
        $data = $request->validate(['reply' => 'sometimes|nullable|string|max:1500', 'visible' => 'sometimes|boolean']);
        $changes = ['updated_at' => now()];
        if (array_key_exists('reply', $data)) {
            $reply = filled($data['reply']) ? trim($data['reply']) : null;
            $changes['reply'] = $reply;
            $changes['replied_at'] = $reply === null ? null : ($existing->reply === $reply ? $existing->replied_at : now());
        }
        if (array_key_exists('visible', $data)) {
            $changes['visible'] = $data['visible'];
        }
        DB::table('site_comments')->where('id', $comment)->update($changes);

        return ['comment' => [...$this->publicShape(DB::table('site_comments')->find($comment)), 'visible' => (bool) DB::table('site_comments')->where('id', $comment)->value('visible')]];
    }

    public function destroy(int $comment): array
    {
        abort_unless(DB::table('site_comments')->where('id', $comment)->exists(), 404);
        DB::table('site_comments')->where('id', $comment)->delete();

        return ['ok' => true];
    }
}
