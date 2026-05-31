import { crawlForSignals } from '../crawler/siteCrawler'
import type { Lead, ScrapeStats, ScrapeStatus } from '../types/lead'
import { parseAddressParts } from '../utils/address'
import { cleanText, sleep, waitFor } from '../utils/dom'

type FetchHtml = (url: string) => Promise<string | null>

type ScraperHooks = {
    onLead: (lead: Lead) => void
    onStatus: (status: ScrapeStatus, message: string) => void
    onStats: (stats: ScrapeStats) => void
    fetchHtml: FetchHtml
}

type Listing = {
    id: string
    name: string
    card: HTMLElement
    mapsUrl?: string
}

const DEFAULT_STATS: ScrapeStats = {
    discovered: 0,
    queued: 0,
    processed: 0,
    emailsFound: 0,
}

export class MapsScraper {
    private running = false
    private paused = false
    private discoveryDone = false
    private queue: Listing[] = []
    private seen = new Set<string>()
    private stats: ScrapeStats = { ...DEFAULT_STATS }
    private hooks: ScraperHooks

    constructor(hooks: ScraperHooks) {
        this.hooks = hooks
    }

    stop() {
        this.running = false
        this.paused = false
        this.hooks.onStatus('stopped', 'Stopped by user.')
    }

    pause() {
        if (!this.running || this.paused) return
        this.paused = true
        this.hooks.onStatus('paused', 'Paused. Click resume to continue.')
    }

    resume() {
        if (!this.running || !this.paused) return
        this.paused = false
        this.hooks.onStatus('running', 'Resumed scraping…')
    }

    async start() {
        if (this.running) return

        this.running = true
        this.paused = false
        this.discoveryDone = false
        this.queue = []
        this.seen.clear()
        this.stats = { ...DEFAULT_STATS }
        this.hooks.onStats(this.stats)
        this.hooks.onStatus('running', 'Scanning results…')

        const feed = await waitFor(() => this.findResultsFeed(), {
            timeoutMs: 15000,
            intervalMs: 300,
        })

        if (!feed) {
            this.running = false
            this.hooks.onStatus('error', 'Results panel not found.')
            return
        }

        await Promise.all([this.discoverLoop(feed), this.processLoop(feed)])

        if (!this.running) return
        this.running = false
        this.hooks.onStatus('finished', 'Finished. All results processed.')
    }

    private async discoverLoop(feed: HTMLElement) {
        let idleCycles = 0
        let lastSeen = 0

        while (this.running && !this.discoveryDone) {
            await this.waitWhilePaused()
            if (!this.running) break

            const cards = this.findListingCards(feed)
            for (const card of cards) {
                const listing = this.toListing(card)
                if (!listing || this.seen.has(listing.id)) continue
                this.seen.add(listing.id)
                this.queue.push(listing)
            }

            if (this.seen.size === lastSeen) {
                idleCycles += 1
            } else {
                idleCycles = 0
            }

            lastSeen = this.seen.size
            this.stats.discovered = this.seen.size
            this.stats.queued = this.queue.length
            this.hooks.onStats(this.stats)

            if (this.isEndOfResults(feed, idleCycles)) {
                this.discoveryDone = true
                this.hooks.onStatus('running', 'Discovery completed. Finishing queue…')
                break
            }

            await this.scrollFeed(feed)
            await sleep(400)
        }
    }

    private async processLoop(feed: HTMLElement) {
        while (this.running) {
            await this.waitWhilePaused()
            if (!this.running) break

            if (this.queue.length === 0) {
                if (this.discoveryDone) break
                await sleep(350)
                continue
            }

            const listing = this.queue.shift()
            if (!listing) continue

            this.stats.queued = this.queue.length
            this.hooks.onStats(this.stats)

            const lead = await this.openAndExtract(feed, listing)
            if (lead) {
                this.stats.processed += 1
                if (lead.email) this.stats.emailsFound += 1
                this.hooks.onLead(lead)
                this.hooks.onStats(this.stats)
            }

            await sleep(350)
        }
    }

    private async openAndExtract(feed: HTMLElement, listing: Listing) {
        await this.waitWhilePaused()
        if (!this.running) return null

        const card = this.ensureCard(feed, listing)
        if (!card) return null

        card.scrollIntoView({ block: 'center' })
        const link = card.querySelector<HTMLAnchorElement>('a[href*="/maps/place"]')
        if (link) {
            link.click()
        } else {
            card.click()
        }

        let panel = await waitFor(() => this.findDetailsPanel(listing.name), {
            timeoutMs: 10000,
            intervalMs: 250,
        })

        if (!panel) {
            await sleep(300)
            if (link) {
                link.click()
            } else {
                card.click()
            }
            panel = await waitFor(() => this.findDetailsPanel(listing.name), {
                timeoutMs: 8000,
                intervalMs: 250,
            })
        }

        if (!panel) return this.extractLeadFromCard(listing)

        const lead = this.extractLead(panel, listing)
        if (lead.website && (!lead.email || !lead.facebook || !lead.instagram || !lead.linkedin)) {
            const signals = await crawlForSignals(lead.website, this.hooks.fetchHtml)
            if (signals.email) lead.email = signals.email
            if (signals.facebook) lead.facebook = signals.facebook
            if (signals.instagram) lead.instagram = signals.instagram
            if (signals.linkedin) lead.linkedin = signals.linkedin
        }

        return lead
    }

    private ensureCard(feed: HTMLElement, listing: Listing) {
        if (listing.card.isConnected) return listing.card

        const escaped =
            typeof CSS !== 'undefined' && 'escape' in CSS
                ? CSS.escape(listing.id)
                : listing.id

        if (escaped) {
            const selector = `div[role="article"][data-result-id="${escaped}"]`
            const found = feed.querySelector<HTMLElement>(selector)
            if (found) return found
        }

        const matches = Array.from(
            feed.querySelectorAll<HTMLElement>('div[role="article"]'),
        )

        return (
            matches.find((card) => this.getCardName(card) === listing.name) ?? null
        )
    }

    private findResultsFeed() {
        const candidates = [
            'div[role="feed"]',
            'div[aria-label*="Results"]',
            'div[aria-label*="results"]',
        ]

        for (const selector of candidates) {
            const el = document.querySelector<HTMLElement>(selector)
            if (!el) continue
            if (el.querySelector('div[role="article"]')) return el
        }

        return null
    }

    private findListingCards(feed: HTMLElement) {
        return Array.from(feed.querySelectorAll<HTMLElement>('div[role="article"]'))
    }

    private toListing(card: HTMLElement): Listing | null {
        const name = this.getCardName(card)
        if (!name) return null

        const id =
            card.getAttribute('data-result-id') ??
            card.querySelector<HTMLAnchorElement>('a[href*="/maps/place"]')?.href ??
            card.getAttribute('aria-label') ??
            `${name}-${this.getCardAddress(card)}`

        const mapsUrl = card.querySelector<HTMLAnchorElement>(
            'a[href*="/maps/place"]',
        )?.href

        return {
            id,
            name,
            card,
            mapsUrl,
        }
    }

    private getCardName(card: HTMLElement) {
        const heading = card.querySelector('[role="heading"]')
        if (heading) return cleanText(heading.textContent)

        const labeled = card.querySelector('[aria-label]')
        const label = labeled?.getAttribute('aria-label')
        if (label) return cleanText(label)

        return cleanText(card.textContent)
    }

    private getCardAddress(card: HTMLElement) {
        const address = card.querySelector('[data-item-id="address"]')
        if (address) return cleanText(address.textContent)

        const labeled = card.querySelector('span[aria-label*="Address"]')
        return cleanText(labeled?.getAttribute('aria-label'))
    }

    private getCardRatingAndReviews(card: HTMLElement) {
        const text = cleanText(card.textContent)
        const ratingMatch = text.match(/\b([0-9.]+)\b\s*(?:stars?|rating)?/i)
        const reviewsMatch = text.match(/\((\d[\d,\.]+)\)/)

        return {
            rating: ratingMatch ? ratingMatch[1] : null,
            reviewCount: reviewsMatch ? reviewsMatch[1] : null,
        }
    }

    private findDetailsPanel(expectedName: string) {
        const panels = Array.from(
            document.querySelectorAll<HTMLElement>(
                'div[role="main"], div[role="complementary"]',
            ),
        )

        let fallback: HTMLElement | null = null

        for (const panel of panels) {
            const name = this.getTextBySelectors(panel, ['h1', '[role="heading"]'])
            if (!name) continue

            const hasDataItems = Boolean(
                panel.querySelector('[data-item-id="address"], [data-item-id="phone"]') ||
                panel.querySelector('a[data-item-id="authority"]'),
            )

            if (!expectedName) return panel

            const normalizedName = name.toLowerCase()
            const normalizedExpected = expectedName.toLowerCase()
            if (
                normalizedName === normalizedExpected ||
                normalizedName.includes(normalizedExpected) ||
                normalizedExpected.includes(normalizedName)
            ) {
                if (hasDataItems) return panel
                fallback = panel
            }
        }

        return fallback
    }

    private extractLead(panel: HTMLElement, listing: Listing): Lead {
        const businessName =
            this.getTextBySelectors(panel, ['h1', '[role="heading"]']) || listing.name

        const phone = this.getPhone(panel)
        const website = this.getWebsite(panel)
        const address = this.getAddress(panel)
        const addressParts = parseAddressParts(address)
        const category = this.getCategory(panel)
        const rating = this.getRating(panel)
        const reviewCount = this.getReviewCount(panel)

        return {
            id: listing.id,
            businessName,
            phone: phone || undefined,
            website: website || undefined,
            address: address || undefined,
            city: addressParts.city,
            state: addressParts.state,
            zip: addressParts.zip,
            category: category || undefined,
            rating: rating || undefined,
            reviewCount: reviewCount || undefined,
            facebook: undefined,
            instagram: undefined,
            linkedin: undefined,
            mapsUrl: listing.mapsUrl ?? window.location.href,
        }
    }

    private extractLeadFromCard(listing: Listing): Lead {
        const businessName = listing.name
        const address = this.getCardAddress(listing.card)
        const addressParts = parseAddressParts(address)
        const { rating, reviewCount } = this.getCardRatingAndReviews(listing.card)

        return {
            id: listing.id,
            businessName,
            address: address || undefined,
            city: addressParts.city,
            state: addressParts.state,
            zip: addressParts.zip,
            rating: rating || undefined,
            reviewCount: reviewCount || undefined,
            mapsUrl: listing.mapsUrl ?? window.location.href,
        }
    }

    private getPhone(panel: HTMLElement) {
        const tel = panel.querySelector<HTMLAnchorElement>('a[href^="tel:"]')
        if (tel) return tel.href.replace('tel:', '')

        const byData = this.getDataItemText(panel, 'phone')
        if (byData) return byData

        const byLabel = this.getLabelText(panel, ['phone', 'call'])
        if (byLabel) return byLabel

        return this.getTextBySelectors(panel, ['button[data-item-id="phone"]'])
    }

    private getWebsite(panel: HTMLElement) {
        const link = this.getLinkByLabel(panel, ['website', 'site'])
        if (link) {
            const normalized = this.extractExternalWebsite(link.href)
            return this.isExternalWebsite(normalized) ? normalized : null
        }

        const byData = panel.querySelector<HTMLAnchorElement>(
            'a[data-item-id="authority"]',
        )
        if (!byData?.href) return null

        const normalized = this.extractExternalWebsite(byData.href)
        return this.isExternalWebsite(normalized) ? normalized : null
    }

    private getAddress(panel: HTMLElement) {
        const byData = this.getDataItemText(panel, 'address')
        if (byData) return byData

        const bySelectors = this.getTextBySelectors(panel, [
            'button[data-item-id="address"]',
            'button[aria-label*="Address"]',
            'div[aria-label*="Address"]',
        ])

        return bySelectors
    }

    private getCategory(panel: HTMLElement) {
        const byAction = panel.querySelector<HTMLElement>(
            'button[jsaction*="pane.rating.category"]',
        )
        if (byAction) return cleanText(byAction.textContent)

        return this.getTextBySelectors(panel, [
            'button[aria-label*="Category"]',
            'div[aria-label*="Category"]',
            'button[jsaction*="pane.rating"]',
        ])
    }

    private getRating(panel: HTMLElement) {
        const ratingEl = panel.querySelector<HTMLElement>(
            'span[aria-label*="stars"], span[role="img"][aria-label*="stars"]',
        )
        const label = ratingEl?.getAttribute('aria-label') ?? ''
        const match = label.match(/([0-9.]+)\s*stars?/i)
        return match ? match[1] : null
    }

    private getReviewCount(panel: HTMLElement) {
        const labelEl = panel.querySelector<HTMLElement>(
            'button[jsaction*="pane.rating.moreReviews"]',
        )
        const byLabel = labelEl?.getAttribute('aria-label')
        const text = cleanText(byLabel) || cleanText(labelEl?.textContent)
        const fallback = cleanText(panel.textContent)
        const match = (text || fallback).match(/([0-9,.]+)\s+reviews?/i)
        return match ? match[1] : null
    }

    private getTextBySelectors(root: HTMLElement, selectors: string[]) {
        for (const selector of selectors) {
            const el = root.querySelector<HTMLElement>(selector)
            const text = cleanText(el?.textContent)
            if (text) return text
        }
        return null
    }

    private getDataItemText(root: HTMLElement, dataItemId: string) {
        const el = root.querySelector<HTMLElement>(`[data-item-id="${dataItemId}"]`)
        if (!el) return null

        const label = cleanText(el.getAttribute('aria-label'))
        if (label) return this.stripLabelPrefix(label)

        const text = cleanText(el.textContent)
        return text || null
    }

    private getLabelText(root: HTMLElement, labels: string[]) {
        const elements = Array.from(root.querySelectorAll<HTMLElement>('[aria-label]'))
        for (const el of elements) {
            const label = cleanText(el.getAttribute('aria-label'))
            const lowered = label.toLowerCase()
            if (labels.some((value) => lowered.includes(value))) {
                return this.stripLabelPrefix(label)
            }
        }
        return null
    }

    private stripLabelPrefix(value: string) {
        return value.replace(/^(phone|call|address|website|site)\s*:/i, '').trim()
    }

    private extractExternalWebsite(url: string) {
        try {
            const parsed = new URL(url)
            if (parsed.hostname.includes('google.') && parsed.pathname === '/url') {
                return parsed.searchParams.get('url') ?? parsed.searchParams.get('q') ?? url
            }
        } catch {
            return url
        }

        return url
    }

    private isExternalWebsite(url: string) {
        try {
            const host = new URL(url).hostname.toLowerCase()
            if (host.includes('google.')) return false
            if (host.includes('gstatic.') || host.includes('googleusercontent.')) return false
            return true
        } catch {
            return false
        }
    }

    private getLinkByLabel(root: HTMLElement, labels: string[]) {
        const anchors = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]'))
        for (const anchor of anchors) {
            const label = cleanText(anchor.getAttribute('aria-label'))
            const text = cleanText(anchor.textContent)
            const combined = `${label} ${text}`.toLowerCase()
            if (labels.some((value) => combined.includes(value))) {
                return anchor
            }
        }
        return null
    }

    private async scrollFeed(feed: HTMLElement) {
        const previous = feed.scrollTop
        feed.scrollTop = feed.scrollHeight
        if (feed.scrollTop === previous) {
            feed.scrollBy(0, 800)
        }
    }

    private async waitWhilePaused() {
        while (this.running && this.paused) {
            await sleep(300)
        }
    }

    private isEndOfResults(feed: HTMLElement, idleCycles: number) {
        const text = cleanText(feed.textContent).toLowerCase()
        const hasEndMarker =
            text.includes("you've reached the end") ||
            text.includes('end of the list') ||
            text.includes('no more results')

        const nearBottom =
            feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 8

        return hasEndMarker || (nearBottom && idleCycles >= 4)
    }
}
