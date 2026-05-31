export const normalizeUrl = (url?: string | null) => {
    if (!url) return null
    const trimmed = url.trim()
    if (!trimmed) return null
    if (/^https?:\/\//i.test(trimmed)) return trimmed
    return `https://${trimmed}`
}

export const toAbsoluteUrl = (base: string, path: string) => {
    try {
        return new URL(path, base).toString()
    } catch {
        return null
    }
}

export const sameOrigin = (a: string, b: string) => {
    try {
        return new URL(a).origin === new URL(b).origin
    } catch {
        return false
    }
}
