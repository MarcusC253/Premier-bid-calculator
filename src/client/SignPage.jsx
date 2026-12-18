import { useEffect, useState } from 'react'
import Wordmark from '../components/Wordmark'
import { PROPOSAL_COMPANY as CO } from '../config/proposal'

const money = (n) => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** /sign/:id?t=... — client reviews the PDF and signs with a typed name. */
export default function SignPage() {
  const id = decodeURIComponent(window.location.pathname.split('/')[2] || '')
  const t = new URLSearchParams(window.location.search).get('t') || ''
  const api = `/.netlify/functions/sign-proposal?id=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}`
  const [info, setInfo] = useState(null)
  const [err, setErr] = useState('')
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pdfKey, setPdfKey] = useState(0)
  const [signedPdfUrl, setSignedPdfUrl] = useState('')

  useEffect(() => {
    fetch(api).then(async (r) => {
      const d = await r.json().catch(() => ({}))
      r.ok ? setInfo(d) : setErr(d.error || 'Could not load the proposal right now')
    }).catch(() => setErr('Could not load the proposal'))
  }, [api])

  async function sign() {
    setBusy(true); setErr('')
    try {
      const r = await fetch('/.netlify/functions/sign-proposal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, t, name, agree }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Could not sign')
      setInfo({ ...info, status: 'signed', signed: d.signed })
      if (d.pdf) {
        const bytes = Uint8Array.from(atob(d.pdf), (c) => c.charCodeAt(0))
        setSignedPdfUrl(URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })))
      }
      setPdfKey((k) => k + 1)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const signed = info?.status === 'signed'
  return (
    <div className="relative min-h-screen z-10">
      <header className="px-5 sm:px-8 pt-6 pb-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Wordmark />
          <a href={`tel:${CO.phone.replace(/[^\d]/g, '')}`} className="text-xs font-mono text-navy-400">{CO.phone}</a>
        </div>
      </header>
      <main className="px-4 sm:px-8 pb-20">
        <div className="max-w-3xl mx-auto space-y-4">
          {!info && !err && <div className="text-navy-400 text-sm">Loading your proposal…</div>}
          {err && !info && <div className="bg-white rounded-2xl border border-navy-100 p-6 text-sm">{err}. Please call {CO.phone}.</div>}
          {info && (
            <>
              <div className="bg-white rounded-2xl shadow-card border border-navy-100 p-6 space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-widest text-navy-400">{info.title}</div>
                    <h1 className="font-display text-2xl font-semibold text-ink">{info.business}</h1>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-navy-400">{info.totalLabel}</div>
                    <div className="text-2xl font-semibold text-ink">{money(info.total)}{info.kind === 'recurring' ? '/mo' : ''}</div>
                  </div>
                </div>
                {signed ? (
                  <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-900">
                    Signed by <b>{info.signed?.name}</b>. Thank you! A signed copy is on its way to your email, and we'll reach out to schedule your start.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="text-sm font-medium text-ink">Type your full name to sign</span>
                      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={info.contact || 'Full name'}
                        className="mt-1.5 w-full px-4 py-3 bg-white border border-navy-200 rounded-lg text-ink focus:outline-none focus:border-ink" />
                    </label>
                    <label className="flex items-start gap-3 text-sm text-ink cursor-pointer">
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1" />
                      <span>I agree to this proposal and its terms and conditions, and I am authorized to sign for {info.business}. I agree that typing my name is my electronic signature.</span>
                    </label>
                    {err && <div className="text-sm text-red-600">{err}</div>}
                    <button type="button" onClick={sign} disabled={busy || name.trim().length < 2 || !agree}
                      className="w-full px-6 py-3.5 bg-ink text-white rounded-xl font-medium hover:bg-navy-700 disabled:bg-navy-100 disabled:text-navy-300">
                      {busy ? 'Signing…' : 'Sign'}
                    </button>
                  </div>
                )}
              </div>
              <iframe key={pdfKey} title="Proposal" src={signedPdfUrl || `${api}&format=pdf&v=${pdfKey}`}
                className="w-full h-[80vh] bg-white rounded-2xl shadow-card border border-navy-100" />
            </>
          )}
        </div>
      </main>
    </div>
  )
}
