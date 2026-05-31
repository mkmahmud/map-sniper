const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,}/g

export const extractEmailsFromText = (text: string) => {
    if (!text) return []
    const matches = text.match(EMAIL_REGEX) ?? []
    const unique = new Set<string>()
    for (const raw of matches) {
        const normalized = raw.replace(/[),.;:]+$/, '').toLowerCase()
        if (normalized) {
            unique.add(normalized)
        }
    }
    return Array.from(unique)
}
