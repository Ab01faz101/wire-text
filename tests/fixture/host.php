<?php

// Isolated test fixture. It must never serve traffic on an application host.
if (!in_array(PHP_SAPI, ['cli', 'cli-server'], true) || getenv('WIREPEN_E2E') !== '1') {
    exit;
}

use Illuminate\Auth\GenericUser;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Livewire\Component;
use Livewire\Livewire;

require __DIR__.'/vendor/autoload.php';

class DemoArticle extends Component
{
    public string $body = '<p>Initial</p>';
    public array $form = ['intro' => '<p>Second</p>'];
    public string $saved = '';
    public bool $show = true;

    public function loadArticle(): void
    {
        $this->dispatch('wirepen-set', model: 'body', html: '<h3>Loaded</h3>')->self();
    }

    public function save(): void
    {
        $this->saved = $this->body;
    }

    public function render()
    {
        return view('article');
    }
}

class FixtureUser
{
    public function handle($request, $next)
    {
        $id = $request->header('X-Fixture-User', '7');
        if ($id !== 'guest') {
            auth()->setUser(new GenericUser(['id' => (int) $id]));
        }

        return $next($request);
    }
}

$app = Application::configure(basePath: __DIR__)
    ->withRouting(using: function () {
        Livewire::component('demo-article', DemoArticle::class);
        Route::view('/', 'home')->middleware('web');
    })
    ->withMiddleware(fn ($middleware) => $middleware->prepend(FixtureUser::class))
    ->withExceptions(fn ($exceptions) => null)
    ->create();

if (PHP_SAPI === 'cli') {
    exit($app->handleCommand(new Symfony\Component\Console\Input\ArgvInput()));
}
$app->handleRequest(Request::capture());
