# WirePen · Laravel Livewire Rich Text Editor

[راهنمای فارسی](README.fa.md)

WirePen connects a local TinyMCE 8 editor to a Livewire property. It includes a right-to-left writing surface, a live HTML panel, language-tagged code blocks and signed Laravel image uploads. The distribution includes the browser assets. No CDN, API key, npm or frontend build is required to use it.

```blade
<x-wirepen::editor wire:model="body" />
```

## Install the ZIP

Requires PHP 8.2+ with fileinfo, a compatible Laravel 11–13 installation, and Livewire 3.5+ or 4. Tested with PHP 8.4, Laravel 12, Livewire 3.8 and Livewire 4.4. Use a standard HTML5 layout with Livewire scripts and its bundled Alpine.

Extract the `wirepen` directory to `packages/wirepen` in your Laravel app. Confirm that `packages/wirepen/composer.json` exists. Run these commands from the app root. The local Composer repository supplies the package without a Packagist release.

```sh
composer config repositories.wirepen path packages/wirepen
composer require "wirepen/wirepen:@dev"
php artisan vendor:publish --tag=wirepen-assets
php artisan storage:link
```

Skip the last command if you do not use Laravel's public disk or its storage link already exists. Run `php artisan vendor:publish --tag=wirepen-assets --force` when upgrading. To customize upload limits and middleware, publish the optional settings with `php artisan vendor:publish --tag=wirepen-config`.

## Livewire binding

Declare a public string, for example `public string $body = '';`. Set its initial value in mount. The following view works in a Livewire component that defines a save action.

```blade
<form wire:submit="save">
    <x-wirepen::editor wire:model="body" disk="public" path="posts/images" dir="rtl" />
    @error('body') <span>{{ $message }}</span> @enderror
    <button type="submit">Save</button>
</form>
```

Use plain `wire:model`. Changes update local Livewire state immediately and travel with the next request. Nested names such as `form.body` are supported. Give each editor a distinct model and use stable keys in loops. The defaults are `public`, `wirepen/images`, and `rtl`. Use `dir="ltr"` for left-to-right content. Change the key to remount an editor when its storage options change.

### Load an existing article

Direct assignment to the bound property updates the editor. For an explicit replacement, send the event to the hosting component. Use the same model name as in Blade. An empty string clears the editor. Loading different HTML resets the undo stack.

```php
public function edit(\App\Models\Post $post): void
{
    \Illuminate\Support\Facades\Gate::authorize('update', $post);
    $this->body = $post->body ?? '';
    $this->dispatch('wirepen-set', model: 'body', html: $this->body)->self();
}
```

## Editing

- Select H2–H6, bold, italic, underline, strikethrough, alignment, colors, direction, block quotes, ordered and unordered lists with nesting, or editable tables.
- Set link targets to `_self` or `_blank`. Use Image for URLs, upload, alt text and dimensions. Media accepts a video URL or compatible embed. The toolbar also has direct upload buttons for photos (آپلود عکس) and videos (آپلود ویدئو). Edit an inserted photo with Image for dimensions and alt text.
- Select text and use the code block action in the selection toolbar. Choose PHP, JS or another language. The output is escaped text inside `<pre dir="ltr"><code class="language-js">...</code></pre>`. Reopen the action inside a block to edit it.
- Select an element or its parent in **ID / Class**. Multiple classes are space-separated.
- **HTML** opens the live source panel. The canonical HTML is normalized by TinyMCE. Incomplete tags stay editable until blur. Unsupported markup can be removed. Use Ctrl+Z for undo and the toolbar for redo, search, preview and fullscreen.

## Security and storage

Authorize your save action, validate the property and **sanitize HTML on the server** before rendering it. Do not trust client-side filtering. Use a server-side allowlist appropriate to your content, including safe link protocols and trusted video origins. Store the sanitized output in your own model, typically in a longText column. WirePen creates no tables.

The POST routes `/wirepen/images` and `/wirepen/videos` require web session, CSRF and a temporary signature tied to the user, disk and folder. Only supply trusted disk and folder props. Use a disk that generates browser-accessible URLs. Guests can insert media by URL. Setting upload.allow_guests to true permits session-bound uploads by unauthenticated visitors. Consider disk quotas. MP4 and WebM files go into the videos subfolder with a default 50 MiB limit (upload.video_max_kb). PHP and web server request limits also apply. When upgrading, run composer dump-autoload and php artisan optimize:clear before republishing assets. To restrict uploads further add a gate middleware to `upload.middleware` in the published config. Default limits are 5 MiB, 8192 pixels on either axis, JPEG, PNG, GIF or WebP, 30 requests per minute and four-hour signed links. Keep a draft before refreshing an expired session. Uploads are immediate. Removing a reference from HTML does not delete the file.

## Development

- PHP integration lives in `src/`, the Blade component in `resources/views/components/`, and browser modules in `public/`.
- Rebuild the bundled editor assets with `npm ci && npm run assets`. The npm version is locked.
- To run the local Chromium test on Linux, use Node 20+, Composer, PHP CLI, npm and an installed Chromium. Run the following in the package root.

```sh
npm ci
composer install --working-dir=tests/fixture
CHROMIUM=/usr/bin/chromium npm test
```

Use `composer update --working-dir=tests/fixture --with "livewire/livewire:^3.6"` or `^4.0` to select the tested major. The test starts its own loopback Laravel server. The fixture mocks a logged-in user and is only for local testing. Do not expose it on a public server.

## License

WirePen is GPL-2.0-or-later. See [LICENSE](LICENSE). TinyMCE 8.11.1 is included under its GPL option. See [terms](public/tinymce/license.md), [notices](public/tinymce/notices.txt), and [TinyMCE source](https://github.com/tinymce/tinymce/tree/8.11.1). Review distribution obligations before integrating with closed-source software. Commercial plugins are not included.
