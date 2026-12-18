import { Field, TextInput, DateInput, NumberInput, CheckCard } from './Inputs'
import { FREQUENCIES } from '../config/pricing'
import { APPLIANCE_ADDONS } from '../config/proposal'

/** Recurring: start date, service days, appliance add-ons, optional supplies add-on. */
export default function StepSchedule({ facility, schedule, setSchedule, recurring, setRecurring, errors }) {
  const upd = (k) => (v) => setSchedule({ ...schedule, [k]: v })
  const freq = FREQUENCIES.find((f) => f.id === facility?.frequency)
  return (
    <div className="space-y-5 animate-fade-up">
      <header className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">Schedule</h2>
        <p className="text-sm text-navy-500">Leave the start date blank to show "To be scheduled".</p>
      </header>
      <div className="space-y-4">
        <Field label="Start date" hint="Optional">
          <DateInput value={schedule.start_date} onChange={upd('start_date')} />
        </Field>
        <Field label={`Which days and what time?${freq ? ` (${freq.label})` : ''}`} hint='e.g. "Wednesday and Friday evenings"' error={errors?.service_days}>
          <TextInput value={schedule.service_days} onChange={upd('service_days')} placeholder="Wednesday and Friday evenings" />
        </Field>
        {APPLIANCE_ADDONS.map((a) => {
          const cur = recurring.appliances?.[a.id] || {}
          const setA = (v) => setRecurring({ ...recurring, appliances: { ...(recurring.appliances || {}), [a.id]: { ...cur, ...v } } })
          const times = Math.max(1, Math.round(Number(cur.perMonth) || 1))
          return (
            <CheckCard key={a.id} checked={!!cur.on} onChange={(c) => setA({ on: c, perMonth: cur.perMonth || 1 })}
              label={`${a.label} ($${a.price} each time)`}>
              <Field label="Times per month" hint={`Adds $${a.price * times}/mo to the price (client sees one total)`}>
                <NumberInput value={cur.perMonth} onChange={(v) => setA({ perMonth: v })} suffix="× / mo" />
              </Field>
            </CheckCard>
          )
        })}
        <CheckCard
          checked={!!recurring.suppliesOffered}
          onChange={(c) => setRecurring({ ...recurring, suppliesOffered: c })}
          label="Offer optional restroom supplies (toilet paper, liners, seat covers)"
        >
          <Field label="Supplies price per month" hint="Costco cost × 1.20" error={errors?.suppliesPrice}>
            <NumberInput value={recurring.suppliesPrice} onChange={(v) => setRecurring({ ...recurring, suppliesPrice: v })} suffix="$/mo" />
          </Field>
        </CheckCard>
      </div>
    </div>
  )
}
