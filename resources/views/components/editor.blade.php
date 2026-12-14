@props(['disk' => null, 'path' => null, 'dir' => null])
@php
    $options = \WirePen\EditorOptions::make($attributes, $disk, $path, $dir);
@endphp
<div wire:ignore data-wirepen="{{ $options['model'] }}"
     {{ $attributes->whereDoesntStartWith('wire:model') }}
     x-data="{
        closed: false,
        release: null,
        async init() {
            const root = this.$el;
            const options = @js($options);
            const wire = this.$wire;
            try {
                const module = await import(options.assets + '/wirepen.js');
                if (!this.closed) this.release = module.connect(root, wire, options);
            } catch (error) {
                root.querySelector('[role=alert]').textContent = 'WirePen: ' + error.message;
            }
        },
        destroy() {
            this.closed = true;
            this.release?.();
        }
     }">
    <textarea data-editor hidden aria-label="WirePen"></textarea>
    <textarea data-source hidden dir="ltr" spellcheck="false" aria-label="HTML"
              style="width:100%;min-height:16rem;padding:1rem;background:#111827;color:#e5edff;font:15px/1.65 monospace;box-sizing:border-box;resize:vertical"></textarea>
    <div role="alert" dir="auto"></div>
</div>
