import { useEffect, useState } from 'react'
import { Field, NumberInput } from './Inputs'

const money = (n) => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/**
 * Shows the exact PDF the client will get. Marcus checks it here; nothing is
 * sent from this screen until the Send step is built (step 4 of the plan).
 */
export default function ProposalPreview({ proposal, recurring, setRecurring, onRestart, onBack }) {
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')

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
            {isRecurring && proposal.calculated !== proposal.total && (
              <div className="text-xs text-navy-400">Calculator: {money(proposal.calculated)}/mo</div>
            )}
          </div>
        </div>

        {isRecurring && (
          <Field label="Price on the proposal" hint={`Blank = calculator price (${money(proposal.calculated)}/mo)`}>
            <NumberInput value={recurring.priceOverride} onChange={(v) => setRecurring({ ...recurring, priceOverride: v })} placeholder={String(proposal.calculated)} suffix="$/mo" />
          </Field>
        )}

        <div className="grid grid-cols-2 gap-3">
          <a href={url || undefined} download={fileName}
            className={`px-6 py-3.5 rounded-xl font-medium text-center transition-all shadow-card ${url ? 'bg-ink text-white hover:bg-navy-700' : 'bg-navy-100 text-navy-300 pointer-events-none'}`}>
            Download PDF
          </a>
          <button type="button" disabled
            className="px-6 py-3.5 bg-navy-100 text-navy-300 rounded-xl font-medium cursor-not-allowed"
            title="Coming in the next build step">
            Send to client (next step)
          </button>
        </div>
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
