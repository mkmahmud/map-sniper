export type Lead = {
    id: string
    businessName: string
    category?: string
    rating?: string
    reviewCount?: string
    phone?: string
    website?: string
    email?: string
    address?: string
    city?: string
    state?: string
    zip?: string
    facebook?: string
    instagram?: string
    linkedin?: string
    mapsUrl?: string
}

export type ScrapeStatus =
    | 'idle'
    | 'running'
    | 'paused'
    | 'stopped'
    | 'finished'
    | 'error'

export type ScrapeStats = {
    discovered: number
    queued: number
    processed: number
    emailsFound: number
}

export type ScrapeState = {
    status: ScrapeStatus
    message: string
    leads: Lead[]
    stats: ScrapeStats
}
