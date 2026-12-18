import { Field, TextInput, DateInput, NumberInput, CheckCard } from './Inputs'
import { APPLIANCE_ADDONS } from '../config/proposal'
import { oneTimeLabor } from '../lib/proposal'

const money = (n) => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** One-time: what the job is, crew x hours, and extra priced lines. */
export default function StepOneTimeJob({ oneTime, setOneTime, schedule, setSchedule, errors }) {
  const upd = (k) => (v) => setOneTime({ ...oneTime, [k]: v })
  const extras = oneTime.extras || []
  const setExtra = (i, k, v) => upd('extras')(extras.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const labor = oneTimeLabor(oneTime)
  const extrasTotal = extras.reduce((s, x) => s + (Number(x.price) || 0), 0)
    + APPLIANCE_ADDONS.reduce((s, a) => s + (oneTime.appliances?.[a.id] ? a.price : 0), 0)

  return (
    <div className="space-y-5 animate-fade-up">
      <header className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">One-time job</h2>
        <p className="text-sm text-navy-500">Crew and hours set the labor price. Add any flat-priced extras below.</p>
      </header>
      <div className="space-y-4">
        <Field label="Job name" hint='e.g. "Deep clean" or "Move-out clean"' error={errors?.title}>
          <TextInput value={oneTime.title} onChange={upd('title')} placeholder="Deep clean" />
        </Field>
        <Field label="Site" hint='e.g. "Salon, approx. 450 sq ft"'>
          <TextInput value={oneTime.siteDescription} onChange={upd('siteDescription')} placeholder="Office, approx. 3,000 sq ft" />
        </Field>
        <Field label="Date of service" hint="Optional">
          <DateInput value={schedule.start_date} onChange={(v) => setSchedule({ ...schedule, start_date: v })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Crew size" error={errors?.crew}>
            <NumberInput value={oneTime.crew} onChange={upd('crew')} suffix="people" />
          </Field>
          <Field label="Hours on site" error={errors?.hours}>
            <NumberInput value={oneTime.hours} onChange={upd('hours')} suffix="hrs" />
          </Field>
        </div>
        <div className="text-sm text-navy-500">Labor: <span className="font-medium text-ink">{money(labor)}</span></div>

        {APPLIANCE_ADDONS.map((a) => (
          <CheckCard key={a.id} checked={!!oneTime.appliances?.[a.id]}
            onChange={(c) => upd('appliances')({ ...(oneTime.appliances || {}), [a.id]: c })}
            label={`${a.label} ($${a.price})`} />
        ))}
        <div className="space-y-2">
          <div className="text-sm font-medium text-ink">Extras (flat price)</div>
          {extras.map((x, i) => (
            <div key={i} className="grid grid-cols-[1fr_8rem_auto] gap-2 items-center">
              <TextInput value={x.label} onChange={(v) => setExtra(i, 'label', v)} placeholder="Machine floor scrub" />
              <NumberInput value={x.price} onChange={(v) => setExtra(i, 'price', v)} suffix="$" />
              <button type="button" onClick={() => upd('extras')(extras.filter((_, j) => j !== i))}
                className="px-2 text-navy-400 hover:text-red-600 text-sm" aria-label="Remove extra">✕</button>
            </div>
          ))}
          <button type="button" onClick={() => upd('extras')([...extras, { label: '', price: '' }])}
            className="text-sm font-medium text-navy-500 hover:text-ink">+ Add an extra</button>
        </div>
        <div className="rounded-lg bg-navy-50 border border-navy-100 px-4 py-3 text-sm">
          Total: <span className="font-semibold text-ink">{money(labor + extrasTotal)}</span>
        </div>
      </div>
    </div>
  )
}
