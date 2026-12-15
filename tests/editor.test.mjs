import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, copyFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const cwd = fileURLToPath(new URL('./fixture/', import.meta.url))
const php = process.env.PHP_BINARY || 'php'
const addr = '127.0.0.1:' + (process.env.WIREPEN_PORT || 8190)
const url = 'http://' + addr
const env = { ...process.env, WIREPEN_E2E: '1', APP_ENV: 'testing', APP_URL: url,
    APP_KEY: 'base64:' + randomBytes(32).toString('base64'), CACHE_STORE: 'array', SESSION_DRIVER: 'file' }

test('WirePen on a real Livewire page', { timeout: 90000 }, async t => {
    for (const dir of ['public', 'app', 'bootstrap/cache', 'storage/framework/cache', 'storage/framework/views', 'storage/framework/sessions']) {
        mkdirSync(cwd + dir, {recursive: true})
    }
    copyFileSync(cwd + 'index.php.stub', cwd + 'public/index.php')
    execFileSync(php, ['host.php', 'package:discover'], { cwd, env })
    execFileSync(php, ['host.php', 'vendor:publish', '--tag=wirepen-assets', '--force'], { cwd, env })
    execFileSync(php, ['host.php', 'storage:link'], { cwd, env })
    const child = spawn(php, ['-S', addr], { cwd: cwd + 'public', env, stdio: 'ignore' })
    t.after(() => child.kill())
    for (let i=0; i<80; i++) {
        if (child.exitCode !== null) throw Error('Test server failed to start')
        try {
            const response = await fetch(url)
            if (response.ok) break
            throw Error('Laravel returned ' + response.status)
        } catch (error) {
            if (i===79 || !(error instanceof TypeError)) throw error
            await wait(100)
        }
    }

    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || 'chromium' })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: {width: 1440, height: 980} })
    page.setDefaultTimeout(7500)
    const errors = []
    page.on('pageerror', err => { errors.push(err.message); console.error(err.message) })
    page.on('response', r => { if (r.status()>=400 && !r.url().includes('/wirepen/images')) errors.push(r.status() + ' ' + r.url()) })
    await page.goto(url)
    const count = n => page.waitForFunction(num => window.tinymce?.get().filter(e => e.initialized).length === num, n)
    await count(2)
    const main = page.locator('[data-wirepen="body"]')
    const source = main.locator('[data-source]')
    const matches = text => page.waitForFunction(expected => document.querySelector('[data-source]').value === expected, text)
    const focusBlock = () => page.evaluate(() => {
        const e = tinymce.get(document.querySelector('[data-editor]').id)
        e.focus()
        e.selection.select(e.getBody().firstElementChild, true)
    })
    const saved = async html => {
        await page.click('#save')
        await page.waitForFunction(expected => document.querySelector('output').textContent === expected, html)
    }

    await main.getByText('HTML', {exact:true}).click()
    await matches('<p>Initial</p>')
    await source.fill('<h2 id="story">Hello</h2>')
    await saved('<h2 id="story">Hello</h2>')
    await page.click('#load')
    await matches('<h3>Loaded</h3>')
    await saved('<h3>Loaded</h3>')
    assert.equal(await page.locator('[data-source]').nth(1).inputValue(), '<p>Second</p>')

    await focusBlock()
    await main.locator('[aria-label="بلوک کد"]').click()
    await page.getByRole('dialog').getByLabel('کد', {exact:true}).fill('echo "<b>";')
    await page.getByRole('button', {name:'اعمال'}).click()
    assert.match(await source.inputValue(), /<pre dir="ltr"><code class="language-php">echo .*&lt;b&gt;.*<\/code><\/pre>/)
    await page.keyboard.press('Control+z')
    await matches('<h3>Loaded</h3>')
    await focusBlock()
    await main.locator('[aria-label="بلوک کد"]').click()
    await page.getByRole('dialog').locator('select').selectOption('js')
    await page.getByRole('button', {name:'اعمال'}).click()
    await matches('<pre dir="ltr"><code class="language-js">Loaded</code></pre>')
    await page.keyboard.press('Control+z')
    await matches('<h3>Loaded</h3>')
    await focusBlock()
    await main.getByText('ID / Class', {exact:true}).click()
    await page.getByLabel('ID', {exact:true}).fill('chapter')
    await page.getByLabel('Class', {exact:true}).fill('lead centered')
    await page.getByRole('button', {name:'اعمال'}).click()
    await matches('<h3 id="chapter" class="lead centered">Loaded</h3>')

    const sample = '<h6>Text</h6><blockquote><p>Quote</p></blockquote><ul><li>one</li></ul>' +
        '<ol><li>two</li></ol><table><tbody><tr><td>A</td></tr></tbody></table>' +
        '<p><a href="/blog" target="_blank">Blog</a><video controls src="/film.mp4"></video></p>'
    await source.fill(sample)
    await source.blur()
    const html = await source.inputValue()
    for (const part of ['<h6>', '<blockquote>', '<ul>', '<ol>', '<table', 'target="_blank"', '<video']) {
        assert.ok(html.includes(part), part)
    }
    await saved(html)
    await page.click('#reset')
    await matches('')
    await page.click('#toggle')
    await count(1)
    await page.click('#toggle')
    await count(2)
    assert.equal(await page.locator('[data-source]').nth(1).inputValue(), '<p>Second</p>')

    const uploadRequest = page.waitForRequest(r => r.url().includes('/wirepen/images?'))
    const result = await page.evaluate(async () => {
        const e = tinymce.get(document.querySelector('[data-editor]').id)
        const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        const blob = await (await fetch('data:image/png;base64,' + png)).blob()
        const upload = e.options.get('images_upload_handler')
        const location = await upload({blob:()=>blob, filename:()=>'a.png'})
        e.insertContent('<img width="42" height="23" alt="image" src="' + location + '">')
        let rejected = false
        try {
            await upload({blob:()=>new Blob(['not a picture']), filename:()=>'a.png'})
        } catch (error) { rejected = error.remove === true }
        return { location, rejected }
    })
    assert.match(result.location, /\/storage\/articles\/photos\/.+\.png$/)
    assert.equal(result.rejected, true)
    const img = await source.inputValue()
    for (const attr of ['alt="image"', 'width="42"', 'height="23"']) assert.ok(img.includes(attr))
    await saved(img)
    assert.equal(await page.evaluate(() => tinymce.get(document.querySelector('[data-editor]').id).options.get('directionality')), 'rtl')
    const original = await uploadRequest
    const headers = { 'X-CSRF-TOKEN': original.headers()['x-csrf-token'], 'Accept': 'application/json' }
    const modified = new URL(original.url())
    modified.searchParams.set('path', 'unrelated')
    const invalid = await page.request.post(modified.href, {headers})
    assert.equal(invalid.status(), 403)
    for (const [user, status] of [['8', 403], ['guest', 401]]) {
        const denied = await page.request.post(original.url(), {headers: {...headers, 'X-Fixture-User':user}})
        assert.equal(denied.status(), status)
    }
    const imageResponse = await page.request.get(result.location)
    assert.equal(imageResponse.status(), 200)
    assert.equal(imageResponse.headers()['content-type'], 'image/png')
    for (const [label, file, marker] of [
        ['آپلود عکس', {name:'photo.png', mimeType:'image/png', buffer:await imageResponse.body()}, '.png'],
        ['آپلود ویدئو', fileURLToPath(new URL('./clip.mp4', import.meta.url)), '/videos/'],
    ]) {
        await source.fill('<p>Before</p>')
        await source.blur()
        await focusBlock()
        const choosing = page.waitForEvent('filechooser')
        await main.getByText(label, {exact:true}).click()
        await (await choosing).setFiles(file)
        await page.waitForFunction(part => document.querySelector('[data-source]').value.includes(part), marker)
        const content = await source.inputValue()
        assert.ok(content.includes(marker === '.png' ? '<img' : '<video'))
        await saved(content)
    }
    assert.deepEqual(errors, [])
})
