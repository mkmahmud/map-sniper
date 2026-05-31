import { extractEmailsFromText } from '../utils/email'
import { normalizeUrl, sameOrigin, toAbsoluteUrl } from '../utils/url'

type FetchHtml = (url: string) => Promise<string | null>

export type SiteSignals = {
    email?: string
    facebook?: string
    instagram?: string
    linkedin?: string
}

const EMAIL_PATHS = ['', '/contact', '/about']

const SOCIAL_PATTERNS = [
    { key: 'facebook', match: 'facebook.com' },
    { key: 'instagram', match: 'instagram.com' },
    { key: 'linkedin', match: 'linkedin.com' },
] as const

const extractSocialLinks = (html: string, baseUrl: string): SiteSignals => {
    const result: SiteSignals = {}
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const anchors = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href]'))

    for (const anchor of anchors) {
        const raw = anchor.getAttribute('href')
        if (!raw) continue

        const absolute = toAbsoluteUrl(baseUrl, raw) ?? raw
        const lowered = absolute.toLowerCase()

        for (const pattern of SOCIAL_PATTERNS) {
            if (pattern.key in result) continue
            if (!lowered.includes(pattern.match)) continue
            if (lowered.includes('/share') || lowered.includes('sharer.php')) continue
            result[pattern.key] = absolute
        }

        if (result.facebook && result.instagram && result.linkedin) break
    }

    return result
}

export const crawlForSignals = async (
    siteUrl: string,
    fetchHtml: FetchHtml,
): Promise<SiteSignals> => {
    const baseUrl = normalizeUrl(siteUrl)
    if (!baseUrl) return {}

    const found = new Set<string>()
    let socials: SiteSignals = {}

    for (const path of EMAIL_PATHS) {
        const target = path ? toAbsoluteUrl(baseUrl, path) : baseUrl
        if (!target || !sameOrigin(baseUrl, target)) continue

        const html = await fetchHtml(target)
        if (!html) continue

        const emails = extractEmailsFromText(html)
        for (const email of emails) {
            found.add(email)
        }

        if (!socials.facebook || !socials.instagram || !socials.linkedin) {
            socials = { ...socials, ...extractSocialLinks(html, baseUrl) }
        }

        if (found.size > 0 && socials.facebook && socials.instagram && socials.linkedin) {
            break
        }
    }

    return {
        email: found.size > 0 ? Array.from(found)[0] : undefined,
        facebook: socials.facebook,
        instagram: socials.instagram,
        linkedin: socials.linkedin,
    }
}
