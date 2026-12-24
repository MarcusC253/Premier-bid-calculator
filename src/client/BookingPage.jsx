// ============================================================================
// Book a walkthrough — served at /book
// ============================================================================
// Pick video or in person → see what to expect → book a time on that type's
// GoHighLevel calendar. GHL collects the contact details and sends the
// confirmation and reminders. Wording and calendars: src/config/booking.js
// ============================================================================

import { useState } from 'react'
import { ChoiceCard } from '../components/Inputs'
import { COMPANY } from '../config/pricing'
import { MEDICAL_NOTE, WALKTHROUGH_TYPES } from '../config/booking'

const tel = `tel:${COMPANY.phone.replace(/[^\d]/g, '')}`

export default function BookingPage() {
  // /book?type=video or /book?type=in_person opens with that choice made.
  const [typeId, setTypeId] = useState(() => new URLSearchParams(window.location.search).get('type') || '')
  const type = WALKTHROUGH_TYPES.find((t) => t.id === typeId)

  return (
    <div className="relative min-h-screen z-10">
      <header className="px-5 sm:px-8 pt-6 pb-4">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div className="leading-tight">
            <div className="font-display text-[15px] font-semibold tracking-tight text-ink">Premier Janitorial</div>
            <div className="text-xs text-navy-500">Commercial cleaning, {COMPANY.city}</div>
          </div>
          <a href={tel} className="text-sm text-navy-500 hover:text-ink transition-colors">{COMPANY.phone}</a>
        </div>
      </header>

      <main className="px-4 sm:px-8 pb-16">
        <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-card border border-navy-100 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Book a free walkthrough</h1>
            <p className="text-[15px] text-navy-600">
              We need a quick look at your space to give you a real price. Choose how you'd like to do it.
            </p>
          </div>

          <div className="space-y-2">
            {WALKTHROUGH_TYPES.map((t) => (
              <ChoiceCard
                key={t.id}
                selected={typeId === t.id}
                onClick={() => setTypeId(t.id)}
                label={t.label}
                blurb={t.blurb}
              />
            ))}
          </div>

          {type && <TypeDetails key={type.id} type={type} />}
        </div>
      </main>

      <footer className="px-5 sm:px-8 pb-8 text-center text-xs text-navy-500">
        {COMPANY.name}, {COMPANY.city}
      </footer>
    </div>
  )
}

function TypeDetails({ type }) {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">How it works</h2>
        <ol className="list-decimal pl-5 space-y-1.5 text-[15px] text-navy-600">
          {type.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <p className="text-sm text-navy-500">{type.bestFor}</p>
      </section>

      {type.id === 'video' && (
        <p className="rounded-lg bg-navy-50 px-4 py-3 text-[15px] text-navy-600">
          <strong className="font-medium text-ink">{MEDICAL_NOTE.title}</strong> {MEDICAL_NOTE.text}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">Pick a time</h2>
        {type.calendarUrl ? (
          <iframe
            src={type.calendarUrl}
            title={`Pick a time: ${type.label}`}
            className="w-full h-[900px] border-0"
          />
        ) : (
          <p className="text-[15px] text-navy-600">
            Call <a href={tel} className="font-medium text-ink underline">{COMPANY.phone}</a> and we'll set a time that works for you.
          </p>
        )}
      </section>
    </div>
  )
}
