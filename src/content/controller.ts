import { downloadCsv, leadsToCsv } from '../export/csv'
import { MapsScraper } from '../scraper/mapsScraper'
import type { Lead, ScrapeState, ScrapeStats, ScrapeStatus } from '../types/lead'

const createStats = (): ScrapeStats => ({
    discovered: 0,
    queued: 0,
    processed: 0,
    emailsFound: 0,
})

const createState = (): ScrapeState => ({
    status: 'idle',
    message: 'Ready to scrape.',
    leads: [],
    stats: createStats(),
})

export class ScrapeController {
    private listeners = new Set<(state: ScrapeState) => void>()
    private state = createState()
    private leadMap = new Map<string, Lead>()
    private scraper: MapsScraper

    constructor() {
        this.scraper = new MapsScraper({
            onLead: (lead) => this.handleLead(lead),
            onStatus: (status, message) => this.setStatus(status, message),
            onStats: (stats) => this.setStats(stats),
            fetchHtml: (url) => this.fetchHtml(url),
        })
    }

    getState() {
        return this.state
    }

    subscribe(listener: (state: ScrapeState) => void) {
        this.listeners.add(listener)
        listener(this.state)
        return () => {
            this.listeners.delete(listener)
        }
    }

    start() {
        if (this.state.status === 'running') return
        this.leadMap.clear()
        this.state = createState()
        this.emit()
        void this.scraper.start()
    }

    pause() {
        this.scraper.pause()
    }

    resume() {
        this.scraper.resume()
    }

    stop() {
        this.scraper.stop()
    }

    exportCsv() {
        if (this.state.leads.length === 0) {
            this.setStatus('idle', 'No leads to export yet.')
            return
        }
        const csv = leadsToCsv(this.state.leads)
        downloadCsv(csv)
    }

    private setStatus(status: ScrapeStatus, message: string) {
        this.state = { ...this.state, status, message }
        this.emit()
    }

    private setStats(stats: ScrapeStats) {
        this.state = { ...this.state, stats }
        this.emit()
    }

    private handleLead(lead: Lead) {
        if (this.leadMap.has(lead.id)) return
        this.leadMap.set(lead.id, lead)
        this.state = {
            ...this.state,
            leads: Array.from(this.leadMap.values()),
        }
        this.emit()
    }

    private emit() {
        for (const listener of this.listeners) {
            listener(this.state)
        }
    }

    private fetchHtml(url: string) {
        return new Promise<string | null>((resolve) => {
            chrome.runtime.sendMessage({ type: 'FETCH_HTML', url }, (response) => {
                if (chrome.runtime.lastError) {
                    resolve(null)
                    return
                }
                resolve(response?.ok ? response.html : null)
            })
        })
    }
}
