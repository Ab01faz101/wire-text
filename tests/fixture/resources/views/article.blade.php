<div>
    <button id="save" wire:click="save">Save</button>
    <button id="load" wire:click="loadArticle">Load</button>
    <button id="toggle" wire:click="$toggle('show')">Toggle</button>
    <button id="reset" wire:click="$set('body', '')">Clear</button>
    <output>{{ $saved }}</output>
    <x-wirepen::editor wire:model="body" disk="public" path="articles/photos" />
    @if($show)
        <x-wirepen::editor wire:model="form.intro" dir="ltr" wire:key="intro" />
    @endif
</div>
