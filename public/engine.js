let enginePromise

export async function engine(base) {
    if (window.tinymce) {
        if (String(window.tinymce.majorVersion) !== '8') throw Error('WirePen requires TinyMCE 8.')
        return window.tinymce
    }
    if (!enginePromise) {
        enginePromise = new Promise((resolve, reject) => {
            const script = document.createElement('script')
            script.src = base + '/tinymce/tinymce.min.js'
            script.onload = () => resolve(window.tinymce)
            script.onerror = () => {
                enginePromise = null
                reject(Error('Run php artisan vendor:publish --tag=wirepen-assets'))
            }
            document.head.append(script)
        })
    }
    return enginePromise
}

function uploadHandler(options, signal) {
    return async blob => {
        const form = new FormData()
        form.append('image', blob.blob(), blob.filename())
        const response = await fetch(options.upload, {
            method: 'POST', credentials: 'same-origin', body: form, signal,
            headers: { Accept: 'application/json', 'X-CSRF-TOKEN': options.csrf },
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok || !result.location) {
            const message = [401, 403, 419].includes(response.status)
                ? 'مجوز بارگذاری معتبر نیست. پیش‌نویس را نگه دارید و صفحه را دوباره باز کنید.'
                : result.errors?.image?.[0] || result.message || 'بارگذاری تصویر انجام نشد.'
            throw { message, remove: true }
        }
        return result.location
    }
}

export function settings(options, signal) {
    return {
        license_key: 'gpl',
        base_url: options.assets + '/tinymce',
        suffix: '.min',
        promotion: false,
        height: 480,
        min_height: 300,
        directionality: options.direction,
        convert_urls: false,
        plugins: 'advlist lists link autolink image media table fullscreen preview searchreplace charmap emoticons directionality wordcount visualblocks help anchor quickbars',
        toolbar_mode: 'wrap',
        toolbar: [
            'undo redo | blocks fontsize | bold italic underline strikethrough forecolor backcolor removeformat | align | rtl ltr',
            'bullist numlist outdent indent | blockquote link unlink image media table | wireblock wireattrs wirehtml | searchreplace preview fullscreen',
        ],
        quickbars_selection_toolbar: 'bold italic link | blockquote wireblock',
        quickbars_insert_toolbar: false,
        quickbars_image_toolbar: 'alignleft aligncenter alignright | image wireattrs',
        block_formats: 'Paragraph=p;Heading 2=h2;Heading 3=h3;Heading 4=h4;Heading 5=h5;Heading 6=h6',
        link_target_list: [
            { title: 'همین صفحه', value: '_self' },
            { title: 'صفحهٔ جدید', value: '_blank' },
        ],
        image_description: true,
        image_dimensions: true,
        image_uploadtab: Boolean(options.upload),
        ...(options.upload ? { images_upload_handler: uploadHandler(options, signal) } : {}),
        paste_data_images: false,
        media_live_embeds: false,
        content_style: [
            'body{font:16px/1.85 Tahoma,Arial,sans-serif;overflow-wrap:anywhere}',
            'img,video,iframe{max-width:100%}',
            'pre{direction:ltr;text-align:left;background:#f0f3f9;padding:1em;overflow:auto;tab-size:4}',
            'blockquote{border-inline-start:4px solid #7361df;padding-inline-start:1em;margin-inline:1em}',
        ].join(''),
    }
}
