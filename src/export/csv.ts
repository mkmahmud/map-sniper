import type { Lead } from '../types/lead'

const headers = [
    'business_name',
    'category',
    'rating',
    'review_count',
    'phone',
    'website',
    'email',
    'address',
    'city',
    'state',
    'zip_code',
    'facebook',
    'instagram',
    'linkedin',
    'maps_url',
]

const escapeCsv = (value?: string | null) => {
    const text = value ?? ''
    const escaped = text.replace(/"/g, '""')
    return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped
}

export const leadsToCsv = (leads: Lead[]) => {
    const lines = [headers.join(',')]

    for (const lead of leads) {
        const row = [
            lead.businessName,
            lead.category,
            lead.rating,
            lead.reviewCount,
            lead.phone,
            lead.website,
            lead.email,
            lead.address,
            lead.city,
            lead.state,
            lead.zip,
            lead.facebook,
            lead.instagram,
            lead.linkedin,
            lead.mapsUrl,
        ]
        lines.push(row.map(escapeCsv).join(','))
    }

    return lines.join('\n')
}

export const downloadCsv = (csv: string, filename?: string) => {
    const safeName = filename ?? `maps-leads-${Date.now()}.csv`
    const blob = new Blob([`\ufeff${csv}`], {
        type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = safeName
    anchor.click()
    URL.revokeObjectURL(url)
}
