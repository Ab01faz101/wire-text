const buttons = [
    { type: 'cancel', text: 'لغو' },
    { type: 'submit', text: 'اعمال', primary: true },
]

function editSnippet(editor) {
    const pre = editor.dom.getParent(editor.selection.getNode(), 'pre')
    const previous = pre?.querySelector('code')
    const lang = previous?.className.match(/(?:^|\s)language-([\w+-]+)/)?.[1]
    const languages = ['php', 'js', 'ts', 'html', 'css', 'python', 'sql', 'bash', 'json', 'java', 'c', 'cpp', 'csharp', 'go', 'rust', 'text']
    const selected = lang || 'php'
    const standard = languages.includes(selected)

    editor.windowManager.open({
        title: 'بلوک کد',
        body: { type: 'panel', items: [
            { type: 'selectbox', name: 'language', label: 'زبان برنامه‌نویسی',
                items: [...languages.map(value => ({ value, text: value })), { text: 'سایر', value: 'other' }] },
            { type: 'input', name: 'custom', label: 'نام زبان برای گزینهٔ سایر', enabled: !standard },
            { type: 'textarea', name: 'snippet', label: 'کد' },
        ] },
        initialData: {
            language: standard ? selected : 'other',
            custom: standard ? '' : selected,
            snippet: pre?.textContent ?? editor.selection.getContent({format: 'text'}),
        },
        onChange(dialog, field) {
            if (field.name === 'language') dialog.setEnabled('custom', dialog.getData().language === 'other')
        },
        buttons,
        onSubmit(dialog) {
            const { language, custom, snippet } = dialog.getData()
            const name = language === 'other' ? custom.trim().toLowerCase() : language
            if (!/^[a-z0-9_+-]{1,48}$/.test(name)) {
                editor.windowManager.alert('نام زبان را با حروف انگلیسی، عدد، +، - یا _ بنویسید.')
                return
            }
            dialog.close()
            editor.undoManager.transact(() => {
                const block = pre || editor.getDoc().createElement('pre')
                const code = previous || editor.getDoc().createElement('code')
                const keep = Array.from(code.classList).filter(item => !item.startsWith('language-'))
                code.className = [...keep, 'language-' + name].join(' ')
                code.textContent = snippet
                block.dir = 'ltr'
                block.replaceChildren(code)
                if (!pre) editor.insertContent(block.outerHTML)
            })
            editor.nodeChanged()
        },
    })
}

function editElement(editor) {
    const list = []
    for (let node = editor.selection.getNode(); node && node !== editor.getBody(); node = node.parentElement) {
        list.push(node)
    }
    if (!list.length) {
        editor.windowManager.alert('نشانگر را داخل یک عنصر قرار دهید.')
        return
    }

    const read = node => ({ identifier: node.id, classes: node.getAttribute('class') || '' })
    editor.windowManager.open({
        title: 'ویژگی‌های عنصر',
        body: { type: 'panel', items: [
            { type: 'selectbox', name: 'element', label: 'عنصر',
                items: list.map((node, i) => ({ value: String(i), text: node.localName + (node.id ? '#' + node.id : '') })) },
            { type: 'input', name: 'identifier', label: 'ID' },
            { type: 'input', name: 'classes', label: 'Class' },
        ] },
        initialData: { element: '0', ...read(list[0]) },
        onChange(dialog, field) {
            if (field.name === 'element') dialog.setData(read(list[dialog.getData().element]))
        },
        buttons,
        onSubmit(dialog) {
            const { element, identifier, classes } = dialog.getData()
            const target = list[element]
            const id = identifier.trim()
            const duplicate = id && editor.getDoc().getElementById(id)
            if (/\s/.test(id) || (duplicate && duplicate !== target)) {
                editor.windowManager.alert('شناسه باید یکتا و بدون فاصله باشد.')
                return
            }
            editor.undoManager.transact(() => {
                editor.dom.setAttribs(target, { id: id || null, class: classes.trim() || null })
            })
            dialog.close()
            editor.nodeChanged()
        },
    })
}

export function registerControls(editor, source) {
    const toolbar = editor.ui.registry
    toolbar.addButton('wireblock', {
        icon: 'sourcecode', tooltip: 'بلوک کد', onAction: () => editSnippet(editor),
    })
    toolbar.addButton('wireattrs', {
        text: 'ID / Class', tooltip: 'ویژگی‌های عنصر', onAction: () => editElement(editor),
    })
    toolbar.addToggleButton('wirehtml', {
        text: 'HTML', tooltip: 'نمایش و ویرایش HTML',
        onAction(api) {
            source.hidden = !source.hidden
            api.setActive(!source.hidden)
            if (!source.hidden) {
                source.value = editor.getContent()
                source.focus({preventScroll: true})
            }
        },
    })
}
