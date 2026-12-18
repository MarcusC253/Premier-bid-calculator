import { useEffect, useState } from 'react'
import { Field, NumberInput } from './Inputs'

const money = (n) => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/**
 * Shows the exact PDF the client will get. Marcus checks it here; nothing is
 * sent from this screen until the Send step is built (step 4 of the plan).
 */
export default function ProposalPreview({ proposal, formState, recurring, setRecurring, onRestart, onBack }) {
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')
  const [passcode, setPasscode] = useState(() => localStorage.getItem('pjs_staff_passcode') || '')
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)

  // Any edit after a confirm/send resets the send state.
  useEffect(() => { setConfirming(false); setResult(null) }, [proposal])

  async function send() {
    if (!confirming) { setConfirming(true); return }
    setSending(true); setResult(null)
    try {
      const res = await fetch('/.netlify/functions/staff-send-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode, state: formState }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) localStorage.removeItem('pjs_staff_passcode')
      else if (res.ok) localStorage.setItem('pjs_staff_passcode', passcode)
      setResult(res.ok ? { ok: true, ...data } : { ok: false, error: data.error || `Error ${res.status}`, detail: data.detail })
    } catch (e) {
      setResult({ ok: false, error: 'Could not reach the server', detail: String(e) })
    } finally {
      setSending(false); setConfirming(false)
    }
  }

  useEffect(() => {
    let live = true, made = ''
    import('../lib/proposalPdf')
      .then(({ buildStaffProposalPdf }) => buildStaffProposalPdf(proposal))
      .then((bytes) => {
        if (!live) return
        made = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
        setUrl(made); setErr('')
      })
      .catch((e) => live && setErr(String(e?.message || e)))
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [proposal])

  const fileName = `Premier-Proposal-${(proposal.client.business || 'Client').replace(/[^A-Za-z0-9]+/g, '-')}.pdf`
  const isRecurring = proposal.kind === 'recurring'

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="bg-white rounded-2xl shadow-card border border-navy-100 p-6 space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">Check the proposal</h2>
          <div className="text-right">
            <div className="text-2xl font-semibold text-ink">{money(proposal.total)}{isRecurring ? '/mo' : ''}</div>
            {isRecurring && proposal.applianceMonthly > 0 && (
              <div className="text-xs text-navy-400">Cleaning {money(proposal.servicePrice)} + appliances {money(proposal.applianceMonthly)} (staff only)</div>
            )}
            {isRecurring && proposal.calculated !== proposal.servicePrice && (
              <div className="text-xs text-navy-400">Calculator: {money(proposal.calculated)}/mo</div>
            )}
          </div>
        </div>

        {isRecurring && (
          <Field label="Price on the proposal" hint={`Cleaning only. Blank = calculator price (${money(proposal.calculated)}/mo)`}>
            <NumberInput value={recurring.priceOverride} onChange={(v) => setRecurring({ ...recurring, priceOverride: v })} placeholder={String(proposal.calculated)} suffix="$/mo" />
          </Field>
        )}
        {proposal.belowFloor && (
          <div className="text-sm text-red-700">Below the {money(isRecurring ? proposal.minMonthly : proposal.minTotal)}{isRecurring ? '/mo' : ''} floor price. {isRecurring ? 'Raise the price' : 'Add hours, crew or extras'} to send.</div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <a href={url || undefined} download={fileName}
            className={`px-6 py-3.5 rounded-xl font-medium text-center transition-all shadow-card ${url ? 'bg-ink text-white hover:bg-navy-700' : 'bg-navy-100 text-navy-300 pointer-events-none'}`}>
            Download PDF
          </a>
          <button type="button" onClick={send} disabled={sending || !passcode || result?.ok || proposal.belowFloor}
            className={`px-6 py-3.5 rounded-xl font-medium break-all transition-all shadow-card ${confirming ? 'bg-accent text-ink' : 'bg-ink text-white hover:bg-navy-700'} disabled:bg-navy-100 disabled:text-navy-300 disabled:cursor-not-allowed`}>
            {sending ? 'Sending…' : result?.ok ? 'Sent' : confirming ? `Confirm: send to ${proposal.client.email}` : 'Send to client'}
          </button>
        </div>
        {!result?.ok && (
          <Field label="Staff passcode" hint="Asked once on this device">
            <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-navy-200 rounded-lg text-ink focus:outline-none focus:border-ink" />
          </Field>
        )}
        {result?.ok && (
          <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-900 space-y-1">
            <div><b>Sent</b> to {result.emailedTo} (proposal {result.id}). You got a copy by email.</div>
            <div>{result.ghl?.ok ? `GoHighLevel: deal "${result.ghl.dealName || ''}" moved to Proposal Sent (deal id ${result.ghl.opportunityId || '?'}). Follow-ups will start.` :
              `GoHighLevel was NOT updated (${result.ghl?.note || 'unknown error'}). Move the deal to Proposal Sent by hand.`}</div>
          </div>
        )}
        {result && !result.ok && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            Not sent: {result.error}{result.detail ? ` (${result.detail})` : ''}
          </div>
        )}
        <div className="flex justify-between text-sm">
          <button type="button" onClick={onBack} className="text-navy-400 hover:text-ink">← Edit inputs</button>
          <button type="button" onClick={onRestart} className="text-navy-400 hover:text-ink">Start over</button>
        </div>
      </div>

      {err && <div className="text-sm text-red-600">Could not build the PDF: {err}</div>}
      {url && (
        <iframe title="Proposal preview" src={url}
          className="w-full h-[80vh] bg-white rounded-2xl shadow-card border border-navy-100" />
      )}
    </div>
  )
}
