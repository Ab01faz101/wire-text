<?php

namespace WirePen;

use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

final class WirePenServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../config/wirepen.php', 'wirepen');
    }

    public function boot(): void
    {
        $root = dirname(__DIR__);
        $this->loadViewsFrom($root.'/resources/views', 'wirepen');

        if ($this->app->runningInConsole()) {
            $this->publishes([$root.'/public' => public_path('vendor/wirepen')], 'wirepen-assets');
            $this->publishes([$root.'/config/wirepen.php' => config_path('wirepen.php')], 'wirepen-config');
        }

        if (!$this->app->routesAreCached()) {
            Route::post('/wirepen/images', UploadImage::class)
                ->middleware(['web', 'auth', 'signed', ...config('wirepen.upload.middleware', [])])
                ->name('wirepen.images.store');
        }
    }
}
