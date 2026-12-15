<?php

namespace WirePen;

use Illuminate\Support\Facades\URL;
use Illuminate\View\ComponentAttributeBag;
use InvalidArgumentException;

final class EditorOptions
{
    public static function make(
        ComponentAttributeBag $attributes,
        ?string $disk,
        ?string $path,
        ?string $dir,
    ): array {
        $model = $attributes->wire('model')->value();
        if (!is_string($model) || !preg_match('/^[a-zA-Z_]\w*(?:\.[\w-]+)*$/D', $model)) {
            throw new InvalidArgumentException('WirePen requires wire:model, for example wire:model="form.body".');
        }

        $direction = $dir ?? config('wirepen.direction', 'rtl');
        if (!in_array($direction, ['rtl', 'ltr'], true)) {
            throw new InvalidArgumentException('WirePen direction must be rtl or ltr.');
        }

        $upload = $video = null;
        $identity = UploadMedia::identity(request());
        if ($identity !== null && config('wirepen.upload.enabled', true)) {
            $folder = trim($path ?? config('wirepen.path', 'wirepen/images'), '/');
            $storage = $disk ?? config('wirepen.disk', 'public');
            if (!array_key_exists($storage, config('filesystems.disks', []))) {
                throw new InvalidArgumentException('Unknown WirePen storage disk.');
            }
            if ($folder !== '' && !preg_match('~^[\pL\pN_-]+(?:/[\pL\pN_-]+)*$~uD', $folder)) {
                throw new InvalidArgumentException('WirePen expects a relative folder, for example posts/2026.');
            }

            $sign = fn (string $route) => URL::temporarySignedRoute($route,
                now()->addMinutes((int) config('wirepen.upload.expires_in_minutes', 240)),
                ['user' => $identity, 'disk' => $storage, 'path' => $folder],
            );
            $upload = $sign('wirepen.images.store');
            $video = $sign('wirepen.videos.store');
        }

        return [
            'model' => $model,
            'direction' => $direction,
            'assets' => asset('vendor/wirepen'),
            'upload' => $upload,
            'video' => $video,
            'enabled' => config('wirepen.upload.enabled', true),
            'csrf' => $upload ? csrf_token() : null,
        ];
    }
}
