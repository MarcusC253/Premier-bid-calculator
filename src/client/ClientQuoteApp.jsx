// ============================================================================
// Client self-serve quote — served at /quote
// ============================================================================
// Six questions → monthly price range (with side-by-side frequency cards) →
// contact details → confirmation. Pricing comes from computeClientQuote(),
// which runs the same engine and config as the Consultant view.
// ============================================================================

import { useMemo, useState } from 'react'
import ProgressBar from '../components/ProgressBar'
import { ChoiceCard, CheckCard, Field, TextInput, NumberInput } from '../components/Inputs'
import { CLIENT_QUOTE, COMPANY, FREQUENCIES, POST_CONSTRUCTION } from '../config/pricing'
import { computeClientQuote, formatWholeDollars, upcomingStartMonths } from '../lib/calculate'

const QUESTION_COUNT = 6

const initialAnswers = {
  facility_type: '',
  sqft: '',
  size_range: '',
  floor_mix: '',
  restrooms: '',
  frequency: '',
  add_ons: [],
  pc_phases: [...POST_CONSTRUCTION.defaultPhases],
}

const initialContact = {
  contact_name: '',
  business_name: '',
  contact_email: '',
  contact_phone: '',
  site_address: '',
  start_month: '',
}

// Screens: 1–6 = questions, 'contact' (required before the price), 'price', 'done'
export default function ClientQuoteApp() {
  const [screen, setScreen] = useState(() =>
    window.location.pathname.replace(/\/+$/, '') === '/quote/accepted' ? 'accepted' : 1)
  const [answers, setAnswers] = useState(initialAnswers)
  const [contact, setContact] = useState(initialContact)
  const [error, setError] = useState('')
  const [contactErrors, setContactErrors] = useState({})
  const [sending, setSending] = useState(false)
  // Set once the contact details are captured: { leadId, token }.
  const [lead, setLead] = useState(null)

  const quote = useMemo(
    () => (typeof screen === 'number' || screen === 'accepted' ? null : computeClientQuote(answers)),
    [screen, answers],
  )

  const set = (patch) => setAnswers((a) => ({ ...a, ...patch }))

  function validateQuestion(n) {
    if (n === 1 && !answers.facility_type) return 'Pick the closest match.'
    if (n === 2 && !(Number(answers.sqft) > 0) && !answers.size_range)
      return 'Enter your square footage or pick a size.'
    if (n === 3 && !answers.floor_mix) return 'Pick the closest match.'
    if (n === 4 && !(Number(answers.restrooms) >= 0 && answers.restrooms !== '')) return 'Pick how many restrooms.'
    if (n === 5 && !answers.frequency) return 'Pick how often, or "Not sure yet".'
    return ''
  }

  function go(next) {
    setError('')
    setScreen(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleNext() {
    if (typeof screen === 'number') {
      const msg = validateQuestion(screen)
      if (msg) return setError(msg)
      return go(screen < QUESTION_COUNT ? screen + 1 : 'contact')
    }
  }

  function handleBack() {
    if (screen === 'price') return go(QUESTION_COUNT)
    if (screen === 'contact') return go(QUESTION_COUNT)
    if (typeof screen === 'number' && screen > 1) return go(screen - 1)
  }

  function validateContact() {
    const e = {}
    if (!contact.contact_name.trim()) e.contact_name = 'Required'
    if (!contact.business_name.trim()) e.business_name = 'Required'
    if (!contact.contact_email.trim()) e.contact_email = 'Required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.contact_email)) e.contact_email = 'Enter a valid email'
    if (!contact.contact_phone.trim()) e.contact_phone = 'Required'
    if (!contact.site_address.trim()) e.site_address = 'Required'
    setContactErrors(e)
    return Object.keys(e).length === 0
  }

  // Contact screen → capture the lead, then reveal the price.
  async function handleSeePrice() {
    if (!validateContact()) return
    if (lead) return go(quote?.needsReview ? 'done' : 'price') // already captured
    setSending(true)
    setError('')
    try {
      const res = await postQuote({ step: 'lead', answers, contact })
      backupToNetlifyForms({ answers, contact, quote }).catch(() => {})
      setLead({ leadId: res.leadId, token: res.token })
      go(res.needsReview ? 'done' : 'price')
    } catch {
      setError(`Something went wrong. Please call us at ${COMPANY.phone}.`)
    } finally {
      setSending(false)
    }
  }

  // Price screen → email the PDF proposal for the option they picked.
  async function handleSendProposal() {
    setSending(true)
    setError('')
    try {
      await postQuote({ step: 'proposal', answers, contact, ...lead })
      go('done')
    } catch {
      setError(`Something went wrong sending your proposal. Please call us at ${COMPANY.phone}.`)
    } finally {
      setSending(false)
    }
  }

  const isQuestion = typeof screen === 'number'

  return (
    <div className="relative min-h-screen z-10">
      <header className="px-5 sm:px-8 pt-6 pb-4">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <ClientWordmark />
          <a
            href={`tel:${COMPANY.phone.replace(/[^\d]/g, '')}`}
            className="text-xs font-mono text-navy-400 hover:text-ink transition-colors"
          >
            {COMPANY.phone}
          </a>
        </div>
      </header>

      <main className="px-4 sm:px-8 pb-20">
        <div className="max-w-xl mx-auto">
          {isQuestion && (
            <div className="mb-5">
              <ProgressBar current={screen} total={QUESTION_COUNT} />
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-card border border-navy-100 p-6 sm:p-8">
            {screen === 1 && <QFacility answers={answers} set={set} />}
            {screen === 2 && <QSize answers={answers} set={set} />}
            {screen === 3 && <QFloors answers={answers} set={set} />}
            {screen === 4 && <QRestrooms answers={answers} set={set} />}
            {screen === 5 && <QFrequency answers={answers} set={set} />}
            {screen === 6 && <QAddOns answers={answers} set={set} />}
            {screen === 'price' && (
              <PriceScreen quote={quote} answers={answers} set={set} />
            )}
            {screen === 'contact' && (
              <ContactScreen contact={contact} setContact={setContact} errors={contactErrors} />
            )}
            {screen === 'done' && <DoneScreen contact={contact} quote={quote} />}
            {screen === 'accepted' && <AcceptedScreen />}

            {error && <div className="mt-4 text-sm text-red-600">{error}</div>}

            {screen !== 'done' && screen !== 'accepted' && (
              <div className="mt-8 pt-6 border-t border-navy-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={screen === 1}
                  className="px-4 py-2.5 text-sm font-medium text-navy-500 hover:text-ink
                             disabled:text-navy-200 disabled:cursor-not-allowed transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={screen === 'contact' ? handleSeePrice : screen === 'price' ? handleSendProposal : handleNext}
                  disabled={sending}
                  className="px-6 py-3 bg-ink text-white rounded-lg font-medium text-sm
                             hover:bg-navy-700 transition-colors shadow-card flex items-center gap-2
                             disabled:opacity-60"
                >
                  {nextLabel(screen, quote, sending)}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="px-5 sm:px-8 pb-8">
        <div className="max-w-xl mx-auto pt-6 border-t border-navy-100 text-center text-xs text-navy-400">
          {COMPANY.name} · {COMPANY.city} · {COMPANY.phone}
        </div>
      </footer>
    </div>
  )
}

function nextLabel(screen, quote, sending) {
  if (sending) return 'Sending…'
  if (screen === 'contact') return quote?.needsReview ? 'Request my quote' : 'See my price'
  if (screen === 'price') return 'Email me my proposal'
  return 'Next'
}

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------

function ClientWordmark() {
  return (
    <div className="flex items-center gap-3">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#0A1628" />
        <path
          d="M9 22V10h5.5a3.5 3.5 0 010 7H12v5H9zm3-8h2.3a1.3 1.3 0 000-2.6H12V14zM23 22h-3l-3.5-12h3l1.2 4.6L22 10h3l-2 12z"
          fill="#C8A671"
        />
      </svg>
      <div className="leading-tight">
        <div className="font-display text-[15px] font-semibold tracking-tight text-ink">Premier Janitorial</div>
        <div className="text-[11px] uppercase tracking-[0.18em] text-navy-400 -mt-0.5">Instant Quote</div>
      </div>
    </div>
  )
}

function Question({ title, help, children }) {
  return (
    <div className="space-y-5 animate-fade-up">
      <header className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h2>
        {help && <p className="text-sm text-navy-500">{help}</p>}
      </header>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// The six questions
// ---------------------------------------------------------------------------

function QFacility({ answers, set }) {
  return (
    <Question title="What kind of space do you need cleaned?" help="Pick the closest match. We'll confirm details later.">
      <div className="space-y-2">
        {CLIENT_QUOTE.facilityTypes.map((t) => (
          <ChoiceCard
            key={t.id}
            selected={answers.facility_type === t.id}
            onClick={() => set({ facility_type: t.id })}
            label={t.label}
            blurb={t.blurb}
          />
        ))}
      </div>
    </Question>
  )
}

function QSize({ answers, set }) {
  return (
    <Question
      title="About how many square feet is the space?"
      help="Check your lease or ask your property manager. An exact number gets you a tighter price."
    >
      <Field label="Square feet">
        <NumberInput
          value={answers.sqft}
          onChange={(v) => set({ sqft: v, size_range: v ? '' : answers.size_range })}
          placeholder="e.g. 6000"
          suffix="sq ft"
        />
      </Field>
      <div className="text-xs uppercase tracking-[0.16em] text-navy-400 pt-1">Or pick a size</div>
      <div className="space-y-2">
        {CLIENT_QUOTE.sizeRanges.map((r) => (
          <ChoiceCard
            key={r.id}
            selected={!answers.sqft && answers.size_range === r.id}
            onClick={() => set({ size_range: r.id, sqft: '' })}
            label={r.label}
          />
        ))}
      </div>
    </Question>
  )
}

function QFloors({ answers, set }) {
  return (
    <Question title="What are the floors mostly?" help="Rough is fine. We'll confirm it at your walkthrough.">
      <div className="space-y-2">
        {CLIENT_QUOTE.floorMix.map((m) => (
          <ChoiceCard
            key={m.id}
            selected={answers.floor_mix === m.id}
            onClick={() => set({ floor_mix: m.id })}
            label={m.label}
            blurb={m.blurb}
          />
        ))}
      </div>
    </Question>
  )
}

function QRestrooms({ answers, set }) {
  const n = answers.restrooms === '' ? null : Number(answers.restrooms)
  const isFivePlus = n !== null && n >= 5
  return (
    <Question title="How many restrooms?" help="Count each separate restroom, not each stall.">
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => set({ restrooms: k })}
            className={`py-4 rounded-lg border text-lg font-medium transition-all ${
              n === k ? 'bg-ink text-white border-ink shadow-card' : 'bg-white text-ink border-navy-200 hover:border-navy-400'
            }`}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => set({ restrooms: isFivePlus ? n : 5 })}
          className={`py-4 rounded-lg border text-lg font-medium transition-all ${
            isFivePlus ? 'bg-ink text-white border-ink shadow-card' : 'bg-white text-ink border-navy-200 hover:border-navy-400'
          }`}
        >
          5+
        </button>
      </div>
      {isFivePlus && (
        <Field label="Exact number of restrooms">
          <NumberInput value={answers.restrooms} onChange={(v) => set({ restrooms: v === '' ? 5 : v })} />
        </Field>
      )}
    </Question>
  )
}

function QFrequency({ answers, set }) {
  return (
    <Question title="How often would you like cleaning?" help="Most offices choose 3x or 5x per week.">
      <div className="space-y-2">
        {FREQUENCIES.map((f) => (
          <ChoiceCard
            key={f.id}
            selected={answers.frequency === f.id}
            onClick={() => set({ frequency: f.id })}
            label={f.label}
          />
        ))}
        <ChoiceCard
          selected={answers.frequency === 'not_sure'}
          onClick={() => set({ frequency: 'not_sure' })}
          label="Not sure yet"
          blurb="We'll show 3x per week and the options around it"
        />
      </div>
    </Question>
  )
}

function QAddOns({ answers, set }) {
  const toggle = (id, on) =>
    set({ add_ons: on ? [...answers.add_ons, id] : answers.add_ons.filter((x) => x !== id) })
  return (
    <Question
      title="Any extra services?"
      help="Optional. Not included in your monthly price. Post-construction cleanup gets an instant one-time price; we follow up on the others."
    >
      <div className="space-y-2">
        {CLIENT_QUOTE.addOns.map((a) => (
          <CheckCard
            key={a.id}
            checked={answers.add_ons.includes(a.id)}
            onChange={(on) => toggle(a.id, on)}
            label={a.label}
          >
            {a.id === 'post_construction' && (
              <div className="space-y-2">
                <div className="text-xs text-navy-500">Which cleans do you need? Pick one or more.</div>
                {POST_CONSTRUCTION.phases.map((p) => {
                  const on = answers.pc_phases.includes(p.id)
                  return (
                    <label key={p.id} className="flex items-start gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={on}
                        onChange={(e) => set({
                          pc_phases: e.target.checked
                            ? [...answers.pc_phases, p.id]
                            : answers.pc_phases.filter((x) => x !== p.id),
                        })}
                      />
                      <span><span className="font-medium text-ink">{p.label}</span>
                        <span className="block text-xs text-navy-400">{p.blurb}</span></span>
                    </label>
                  )
                })}
              </div>
            )}
          </CheckCard>
        ))}
      </div>
    </Question>
  )
}

// ---------------------------------------------------------------------------
// Price screen
// ---------------------------------------------------------------------------

function PriceScreen({ quote, answers, set }) {
  if (quote.needsReview) {
    return (
      <div className="space-y-4 animate-fade-up">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          Let's get you an exact quote
        </h2>
        <p className="text-sm text-navy-500">
          Spaces like yours are priced individually. Send us your details and we'll reach out within one
          business day with your quote.
        </p>
      </div>
    )
  }

  const { pick, cards } = quote
  const facilityLabel = CLIENT_QUOTE.facilityTypes.find((t) => t.id === answers.facility_type)?.label
  const floorLabel = CLIENT_QUOTE.floorMix.find((m) => m.id === answers.floor_mix)?.short
  const lockPct = Math.round(CLIENT_QUOTE.lockPercent * 100)

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="space-y-2">
        <div className="text-[11px] uppercase tracking-[0.16em] text-navy-400">Your estimated monthly price</div>
        <div className="font-display text-4xl sm:text-[42px] font-semibold tracking-tight text-ink leading-tight">
          {formatWholeDollars(pick.low)} – {formatWholeDollars(pick.high)}
        </div>
        <div className="text-sm text-navy-500">
          {pick.label}
          {quote.frequencyAssumed && ' (our suggestion)'} · {quote.sqftIsEstimate ? 'about ' : ''}
          {quote.sqftUsed.toLocaleString('en-US')} sq ft{floorLabel ? `, ${floorLabel}` : ''} · {facilityLabel}
        </div>
      </div>

      <p className="text-[15px] text-ink leading-relaxed">
        Your price is locked within this range. We confirm the final number after a short in-person
        walkthrough of your space.
      </p>

      {quote.sqftIsEstimate && (
        <div className="text-sm text-navy-600 bg-navy-50 rounded-lg px-4 py-3">
          This range is wider because we don't have your exact square footage. Go back and add it for a
          tighter estimate, or we'll confirm it at your walkthrough.
        </div>
      )}

      <div>
        <div className="text-[11px] uppercase tracking-[0.16em] text-navy-400 mb-2">Compare how often</div>
        <div className="grid grid-cols-3 gap-2">
          {cards.map((c) => (
            <button
              key={c.frequencyId}
              type="button"
              onClick={() => set({ frequency: c.frequencyId })}
              className={`relative text-left rounded-lg border px-3 pt-5 pb-3 transition-all ${
                c.isPick
                  ? 'border-ink bg-ink text-white shadow-card-lg'
                  : 'border-navy-200 bg-white text-ink hover:border-navy-400'
              }`}
            >
              {c.isPick && (
                <span className="absolute -top-2.5 left-3 px-2 py-0.5 rounded-full bg-accent text-ink text-[10px] font-semibold uppercase tracking-wider">
                  Your pick
                </span>
              )}
              <div className={`text-sm font-medium ${c.isPick ? 'text-white' : 'text-ink'}`}>
                {c.perWeek === 7 ? 'Daily' : `${c.perWeek}x / week`}
              </div>
              <div className={`mt-1 font-mono text-[12px] leading-snug ${c.isPick ? 'text-navy-100' : 'text-navy-500'}`}>
                {formatWholeDollars(c.low)}–<br className="sm:hidden" />
                {formatWholeDollars(c.high)}
              </div>
              <div className={`text-[11px] ${c.isPick ? 'text-navy-200' : 'text-navy-400'}`}>per month</div>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-navy-400">Every option includes the full scope of work. Tap one to switch.</p>
      </div>

      {quote.postConstruction && (
        <div className="rounded-lg border border-navy-200 bg-white px-4 py-3 space-y-1">
          <div className="text-[11px] uppercase tracking-[0.16em] text-navy-400">Post-construction cleanup · one-time</div>
          <div className="font-display text-2xl font-semibold text-ink">
            {formatWholeDollars(quote.postConstruction.low)} – {formatWholeDollars(quote.postConstruction.high)}
          </div>
          <div className="text-sm text-navy-500">{quote.postConstruction.phases.map((p) => p.label).join(' + ')}</div>
        </div>
      )}

      <p className="text-xs text-navy-400 leading-relaxed">
        Your final price stays within ±{lockPct}% unless the space is very different from what you entered (for
        example, square footage off by more than 15%). If that happens, we'll send an updated quote before anything
        is billed.
        {answers.add_ons.some((id) => id !== 'post_construction') && ' Other extra services you picked are quoted separately.'}
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Contact + confirmation
// ---------------------------------------------------------------------------

function ContactScreen({ contact, setContact, errors }) {
  const months = upcomingStartMonths()
  const c = (k) => (v) => setContact({ ...contact, [k]: v })
  return (
    <div className="space-y-5 animate-fade-up">
      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
        Where should we send your quote?
      </h2>
      <p className="text-sm text-navy-500 -mt-2">
        Enter your details to see your price instantly. We'll only contact you about your quote.
      </p>
      <div className="space-y-4">
        <Field label="Your name" error={errors.contact_name}>
          <TextInput value={contact.contact_name} onChange={c('contact_name')} autoComplete="name" />
        </Field>
        <Field label="Business name" error={errors.business_name}>
          <TextInput value={contact.business_name} onChange={c('business_name')} autoComplete="organization" />
        </Field>
        <Field label="Email" hint="Your proposal arrives here" error={errors.contact_email}>
          <TextInput type="email" value={contact.contact_email} onChange={c('contact_email')} inputMode="email" autoComplete="email" />
        </Field>
        <Field label="Mobile phone" hint="We text only about your service" error={errors.contact_phone}>
          <TextInput type="tel" value={contact.contact_phone} onChange={c('contact_phone')} inputMode="tel" autoComplete="tel" />
        </Field>
        <Field label="Service address" hint="The space to be cleaned" error={errors.site_address}>
          <TextInput value={contact.site_address} onChange={c('site_address')} autoComplete="street-address" />
        </Field>
        <Field label="Preferred start month" hint="Service starts the first week of the month">
          <select
            value={contact.start_month}
            onChange={(e) => c('start_month')(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-navy-200 rounded-lg text-ink text-base
                       focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
          >
            <option value="">No preference</option>
            {months.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  )
}

function DoneScreen({ contact, quote }) {
  return (
    <div className="space-y-4 animate-fade-up text-center py-4">
      <div className="mx-auto w-12 h-12 rounded-full bg-ink flex items-center justify-center">
        <svg width="22" height="22" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="M2.5 6L5 8.5L9.5 4" stroke="#C8A671" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
        {quote?.needsReview ? "Thanks, we're on it" : 'Your proposal is on its way'}
      </h2>
      <p className="text-[15px] text-navy-600 leading-relaxed max-w-sm mx-auto">
        {quote?.needsReview
          ? `We'll reach out to ${contact.contact_email} within one business day with your quote.`
          : `It's on its way to ${contact.contact_email}. Ready to get started? Tap "Book my walkthrough" in the email and we'll call to set a time.`}
      </p>
      <p className="text-sm text-navy-400">
        Questions? Call {COMPANY.phone}
      </p>
    </div>
  )
}

function AcceptedScreen() {
  const invalid = new URLSearchParams(window.location.search).get('status') === 'invalid'
  return (
    <div className="space-y-4 animate-fade-up text-center py-4">
      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
        {invalid ? "That link didn't work" : "Thanks! Let's book your walkthrough."}
      </h2>
      <p className="text-[15px] text-navy-600 leading-relaxed max-w-sm mx-auto">
        {invalid
          ? `Please call us at ${COMPANY.phone} or reply to your proposal email and we'll get you started.`
          : "We've been notified and will call you within one business day to set a time for your in-person walkthrough."}
      </p>
      <p className="text-sm text-navy-400">Questions? Call {COMPANY.phone}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Lead capture
// ---------------------------------------------------------------------------
// Primary: the send-proposal function, called twice:
//   step 'lead'     — on the contact screen, before the price is shown:
//                     logs the lead and alerts the owner.
//   step 'proposal' — on the price screen: emails the PDF for the chosen
//                     frequency and updates the same lead row.
// Backup: a Netlify Forms copy (Netlify → Forms → "client-quote"), so no lead
// is lost even if email or the sheet is misconfigured.

async function postQuote(payload) {
  const res = await fetch('/.netlify/functions/send-proposal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`send-proposal failed: ${res.status}`)
  return res.json()
}

async function backupToNetlifyForms({ answers, contact, quote }) {
  const pick = quote?.pick
  const fields = {
    'form-name': 'client-quote',
    contact_name: contact.contact_name,
    business_name: contact.business_name,
    contact_email: contact.contact_email,
    contact_phone: contact.contact_phone,
    site_address: contact.site_address,
    start_month: contact.start_month,
    facility_type: answers.facility_type,
    sqft: quote?.sqftUsed ?? answers.sqft ?? '',
    sqft_is_estimate: quote?.sqftIsEstimate ? 'yes' : 'no',
    floor_mix: answers.floor_mix,
    restrooms: String(answers.restrooms),
    frequency: quote?.frequencyId ?? answers.frequency,
    add_ons: answers.add_ons.join(', '),
    post_construction: quote?.postConstruction ? `${quote.postConstruction.phases.map((p) => p.id).join('+')} ${quote.postConstruction.low}-${quote.postConstruction.high}` : '',
    needs_review: quote?.needsReview ? 'yes' : 'no',
    review_reason: quote?.reviewReason ?? '',
    price_low: pick ? String(pick.low) : '',
    price_high: pick ? String(pick.high) : '',
    price_exact: pick ? String(pick.exact) : '',
  }
  await fetch('/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  })
}
