import { CheckCard } from './Inputs'
import { ONE_TIME_SCOPE } from '../config/proposal'

export default function StepOneTimeScope({ oneTime, setOneTime, errors }) {
  const scope = oneTime.scope || {}
  return (
    <div className="space-y-5 animate-fade-up">
      <header className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">What's included?</h2>
        <p className="text-sm text-navy-500">Each checked block prints with its task list.</p>
      </header>
      <div className="space-y-2">
        {ONE_TIME_SCOPE.map((b) => (
          <CheckCard key={b.id} checked={!!scope[b.id]} label={b.label}
            onChange={(c) => setOneTime({ ...oneTime, scope: { ...scope, [b.id]: c } })}>
            <ul className="text-xs text-navy-500 list-disc pl-4 space-y-0.5">
              {b.tasks.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </CheckCard>
        ))}
      </div>
      {errors?.scope && <div className="text-xs text-red-600">{errors.scope}</div>}
    </div>
  )
}
