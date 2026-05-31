import { useEffect, useMemo, useState } from 'react'
import type { ScrapeController } from '../content/controller'
import type { ScrapeState } from '../types/lead'

type SidebarAppProps = {
  controller: ScrapeController
}

const statusTone: Record<ScrapeState['status'], string> = {
  idle: 'text-slate-300',
  running: 'text-emerald-300',
  paused: 'text-amber-300',
  stopped: 'text-amber-300',
  finished: 'text-sky-300',
  error: 'text-rose-300',
}

const statusDot: Record<ScrapeState['status'], string> = {
  idle: 'bg-slate-400',
  running: 'bg-emerald-400',
  paused: 'bg-amber-400',
  stopped: 'bg-amber-400',
  finished: 'bg-sky-400',
  error: 'bg-rose-400',
}

export const SidebarApp = ({ controller }: SidebarAppProps) => {
  const [state, setState] = useState<ScrapeState>(controller.getState())

  useEffect(() => controller.subscribe(setState), [controller])

  const previewLeads = useMemo(() => state.leads.slice(0, 30), [state.leads])

  return (
    <div className="fixed top-0 right-0 z-[2147483000] h-screen pointer-events-none">
      <aside
        className="pointer-events-auto panel flex h-full w-[380px] min-w-[320px] max-w-[540px] flex-col overflow-hidden resize-x border-l border-white/10 bg-[linear-gradient(180deg,#0c0e12_0%,#090a0e_100%)] shadow-[0_20px_60px_rgba(0,0,0,0.55)]"
        style={{ background: '#0b0c0f', opacity: 1 }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/10 px-4 py-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.4em] text-slate-500">
              Maps Lead Sniper
            </p>
            <h1 className="mt-2 text-xl font-semibold text-slate-100">
              Lead Command Center
            </h1>
            <p className="mt-1 text-xs text-slate-400">Live capture on Google Maps</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-semibold text-white">
              {state.leads.length}
            </p>
            <div className="mt-1 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-300">
              <span className={`h-2 w-2 rounded-full ${statusDot[state.status]}`} />
              {state.status}
            </div>
          </div>
        </header>

        <section className="grid grid-cols-4 gap-2 border-b border-white/10 px-4 py-3 text-xs text-slate-300">
          <div className="rounded-xl border border-white/5 bg-white/5 p-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Discovered</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">
              {state.stats.discovered}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-white/5 p-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Processed</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">
              {state.stats.processed}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-white/5 p-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Queue</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">
              {state.stats.queued}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-white/5 p-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Emails</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">
              {state.stats.emailsFound}
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex gap-2">
            <button
              type="button"
              className="flex-1 rounded-xl bg-emerald-500/90 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/40"
              onClick={() => controller.start()}
              disabled={state.status === 'running'}
            >
              Start
            </button>
            {state.status === 'paused' ? (
              <button
                type="button"
                className="flex-1 rounded-xl border border-white/10 bg-amber-400/90 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-black transition hover:bg-amber-300"
                onClick={() => controller.resume()}
              >
                Resume
              </button>
            ) : (
              <button
                type="button"
                className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => controller.pause()}
                disabled={state.status !== 'running'}
              >
                Pause
              </button>
            )}
            <button
              type="button"
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => controller.stop()}
              disabled={state.status !== 'running'}
            >
              Stop
            </button>
          </div>
          <button
            type="button"
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-white/10"
            onClick={() => controller.exportCsv()}
          >
            Export CSV
          </button>
          <p className={`text-xs ${statusTone[state.status]}`}>{state.message}</p>
        </section>

        <div className="flex-1 overflow-hidden">
          <div className="scrollbar h-full overflow-y-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
                Lead Preview
              </p>
              <p className="text-[10px] text-slate-500">Showing {previewLeads.length}</p>
            </div>
            <div className="mt-3 flex flex-col gap-3">
              {previewLeads.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-400">
                  No leads yet. Start scraping to populate the list.
                </div>
              ) : (
                previewLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-100">
                          {lead.businessName}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {lead.category ?? 'Category unavailable'}
                        </p>
                      </div>
                      <div className="text-right text-xs text-slate-300">
                        <p>{lead.rating ? `${lead.rating}★` : '—'}</p>
                        <p className="text-[10px] text-slate-500">
                          {lead.reviewCount ? `${lead.reviewCount} reviews` : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 grid gap-1 text-[11px] text-slate-300">
                      <p>{lead.address ?? 'Address unavailable'}</p>
                      <p>
                        {[lead.city, lead.state, lead.zip].filter(Boolean).join(', ') ||
                          'City/State/ZIP unavailable'}
                      </p>
                      <p>Phone: {lead.phone ?? '—'}</p>
                      <p>Website: {lead.website ?? '—'}</p>
                      <p>Email: {lead.email ?? '—'}</p>
                      <p>Facebook: {lead.facebook ?? '—'}</p>
                      <p>Instagram: {lead.instagram ?? '—'}</p>
                      <p>LinkedIn: {lead.linkedin ?? '—'}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
