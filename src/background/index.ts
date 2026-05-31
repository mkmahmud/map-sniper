const DEFAULT_TIMEOUT_MS = 12000
const MAX_HTML_LENGTH = 750000

type FetchMessage = {
    type: 'FETCH_HTML'
    url: string
}

const fetchHtml = async (url: string) => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)

    try {
        const response = await fetch(url, {
            signal: controller.signal,
            credentials: 'omit',
            redirect: 'follow',
        })

        if (!response.ok) return null

        const text = await response.text()
        return text.length > MAX_HTML_LENGTH
            ? text.slice(0, MAX_HTML_LENGTH)
            : text
    } catch {
        return null
    } finally {
        clearTimeout(timeout)
    }
}

chrome.runtime.onMessage.addListener(
    (message: FetchMessage, _sender, sendResponse) => {
        if (!message || message.type !== 'FETCH_HTML') return

        const url = message.url
        if (!/^https?:\/\//i.test(url)) {
            sendResponse({ ok: false, html: null })
            return
        }

        void fetchHtml(url).then((html) => {
            sendResponse({ ok: Boolean(html), html })
        })

        return true
    },
)
