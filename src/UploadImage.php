<?php

namespace WirePen;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

final class UploadImage
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless(config('wirepen.upload.enabled', true), 404);
        abort_unless((string) $request->user()->getAuthIdentifier() === $request->query('user'), 403);

        $side = (int) config('wirepen.upload.max_dimension', 8192);
        $request->validate([
            'image' => [
                'bail', 'required', 'file', 'max:'.(int) config('wirepen.upload.max_kb', 5120),
                'image', 'mimes:jpeg,jpg,png,webp,gif',
                "dimensions:max_width={$side},max_height={$side}",
            ],
        ]);

        // The signed URL is the only authority for storage. Ignore fields in the request body.
        $disk = Storage::disk($request->query('disk'));
        $stored = $disk->putFile($request->query('path') ?? '', $request->file('image'));
        abort_if($stored === false, 500, 'WirePen could not write the image.');

        return response()->json(['location' => $disk->url($stored)], 201);
    }
}
