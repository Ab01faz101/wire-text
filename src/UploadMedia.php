<?php

namespace WirePen;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

final class UploadMedia
{
    public static function identity(Request $request): ?string
    {
        if ($request->user()) {
            return 'user:'.$request->user()->getAuthIdentifier();
        }
        if (config('wirepen.upload.allow_guests', false) && $request->hasSession()) {
            return 'guest:'.hash('sha256', $request->session()->getId());
        }
        return null;
    }

    public function __invoke(Request $request): JsonResponse
    {
        abort_unless(config('wirepen.upload.enabled', true), 404);
        $identity = self::identity($request);
        abort_if($identity === null, 401);
        abort_unless($identity === $request->query('user'), 403);
        $video = $request->routeIs('wirepen.videos.store');
        $field = $video ? 'video' : 'image';

        $side = (int) config('wirepen.upload.max_dimension', 8192);
        $request->validate([
            $field => $video ? [
                'bail', 'required', 'file', 'max:'.(int) config('wirepen.upload.video_max_kb', 51200),
                'mimetypes:video/mp4,video/webm', 'mimes:mp4,webm',
            ] : [
                'bail', 'required', 'file', 'max:'.(int) config('wirepen.upload.max_kb', 5120),
                'image', 'mimes:jpeg,jpg,png,webp,gif',
                "dimensions:max_width={$side},max_height={$side}",
            ],
        ]);

        // The signed URL is the only authority for storage. Ignore fields in the request body.
        $disk = Storage::disk($request->query('disk'));
        $folder = $request->query('path') ?? '';
        if ($video) {
            $folder = trim($folder.'/videos', '/');
        }
        $stored = $disk->putFile($folder, $request->file($field));
        abort_if($stored === false, 500, 'WirePen could not write the file.');

        return response()->json(['location' => $disk->url($stored)], 201);
    }
}
