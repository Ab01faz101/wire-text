import { copyFile, mkdir, readdir, rm } from 'node:fs/promises'
import { posix as path } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const root = new URL('../public/tinymce/', import.meta.url)
const from = new URL('../node_modules/tinymce/', import.meta.url)
const { version } = require('tinymce/package.json')
if (version !== require('../package.json').devDependencies.tinymce) throw Error('Run npm ci first')

async function collect(folder = '') {
    for (const item of await readdir(new URL(folder, from), { withFileTypes: true })) {
        const name = path.join(folder, item.name)
        if (item.isDirectory()) {
            await collect(name + '/')
        } else if (/\.min\.(js|css)$/.test(name) || name.startsWith('plugins/help/js/i18n/keynav/')
            || ['license.md', 'notices.txt'].includes(name)) {
            await mkdir(new URL(folder, root), {recursive: true})
            await copyFile(new URL(name, from), new URL(name, root))
        }
    }
}

await rm(root, {recursive: true, force: true})
await collect()
console.log('Bundled TinyMCE ' + version)
