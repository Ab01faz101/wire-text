<?php

return [
    'direction' => 'rtl',
    'disk' => 'public',
    'path' => 'wirepen/images',
    'upload' => [
        'enabled' => true,
        'max_kb' => 5120,
        'max_dimension' => 8192,
        'expires_in_minutes' => 240,
        // Add e.g. 'can:upload-editor-images' if your application requires a gate.
        'middleware' => ['throttle:30,1'],
    ],
];
