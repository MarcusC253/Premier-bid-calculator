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
        {APPLIANCE_ADDONS.map((a) => (
          <CheckCard key={a.id} checked={!!recurring.appliances?.[a.id]?.on}
            onChange={(c) => setRecurring({ ...recurring, appliances: { ...(recurring.appliances || {}), [a.id]: { on: c } } })}
            label={`${a.label}, monthly ($${a.price}/mo)`} />
        ))}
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
