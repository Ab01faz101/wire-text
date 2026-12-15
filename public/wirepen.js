import { registerControls } from './controls.js'
import { engine, settings, registerUploads } from './engine.js'

export function connect(root, wire, options) {
    const target = root.querySelector('[data-editor]')
    const source = root.querySelector('[data-source]')
    const owner = wire.$el
    const { model } = options
    const controller = new AbortController()
    const { signal } = controller
    let editor
    let ready = false
    let applying = false
    let value = wire.$get(model) ?? ''

    // Only the canonical HTML from TinyMCE goes to Livewire. Leave the user's
    // partially typed tags and caret alone while the HTML panel has focus.
    function publish() {
        if (signal.aborted || applying || !ready) return
        const html = editor.getContent()
        if (document.activeElement !== source && source.value !== html) source.value = html
        if (html !== value) {
            value = html
            wire.$set(model, html, false)
        }
    }

    function replace(html, resetHistory) {
        applying = true
        try {
            if (resetHistory) editor.resetContent(html)
            else editor.undoManager.transact(() => editor.setContent(html))
        } finally {
            applying = false
        }
        if (resetHistory) source.value = editor.getContent()
        publish()
    }

    function receive(html) {
        html ??= ''
        if (value === html || signal.aborted) return
        value = html
        if (ready) replace(value, true)
    }

    // Scope events to this Livewire instance and model, even inside nested components.
    owner.addEventListener('wirepen-set', event => {
        if (event.target !== owner || event.detail?.model !== model) return
        const html = event.detail.html ?? ''
        if (typeof html !== 'string') return
        wire.$set(model, html, false)
        receive(html)
    }, { signal })
    const unwatch = window.Alpine.watch(() => wire.$get(model), receive)
    source.addEventListener('input', () => replace(source.value, false), { signal })
    source.addEventListener('blur', () => { source.value = editor.getContent() }, { signal })

    async function start() {
        const tiny = await engine(options.assets)
        if (signal.aborted) return
        target.hidden = false
        const instances = await tiny.init({
            ...settings(options, signal),
            target,
            setup(instance) {
                editor = instance
                registerControls(instance, source)
                registerUploads(instance, options, signal)
                instance.once('init', () => {
                    if (signal.aborted) return
                    ready = true
                    replace(value, true)
                })
                instance.on('input change undo redo ExecCommand SetContent', publish)
            },
        })
        if (!signal.aborted && !instances.length) throw Error('Check the page doctype and WirePen assets.')
    }

    start().catch(error => {
        if (!signal.aborted) root.querySelector('[role=alert]').textContent = 'WirePen: ' + error.message
    })

    return () => {
        controller.abort()
        unwatch()
        editor?.remove()
    }
}
