export type AddressParts = {
    city?: string
    state?: string
    zip?: string
}

const STATE_ZIP_REGEX = /\b([A-Z]{2})\s+(\d{5}(?:-\d{4})?)\b/

export const parseAddressParts = (address?: string | null): AddressParts => {
    if (!address) return {}

    const normalized = address.replace(/\s+/g, ' ').trim()
    const byPattern = normalized.match(/,\s*([^,]+),\s*([A-Z]{2})\s*(\d{5}(?:-\d{4})?)/)
    if (byPattern) {
        return {
            city: byPattern[1].trim(),
            state: byPattern[2].trim(),
            zip: byPattern[3].trim(),
        }
    }

    const parts = normalized.split(',').map((part) => part.trim()).filter(Boolean)
    const tail = parts.slice(-2).join(' ')
    const match = tail.match(STATE_ZIP_REGEX)
    if (match) {
        const state = match[1].trim()
        const zip = match[2].trim()
        const city = parts.length >= 2 ? parts[parts.length - 2] : undefined
        return { city, state, zip }
    }

    return {}
}
