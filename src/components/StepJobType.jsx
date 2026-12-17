import { ChoiceCard } from './Inputs'

export default function StepJobType({ kind, setKind }) {
  return (
    <div className="space-y-5 animate-fade-up">
      <header className="space-y-1.5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          What kind of job?
        </h2>
        <p className="text-sm text-navy-500">
          This picks the pricing method and the terms on the proposal.
        </p>
      </header>
      <div className="space-y-2">
        <ChoiceCard
          selected={kind === 'recurring'}
          onClick={() => setKind('recurring')}
          label="Recurring cleaning"
          blurb="Monthly price from the calculator · month-to-month terms"
        />
        <ChoiceCard
          selected={kind === 'one_time'}
          onClick={() => setKind('one_time')}
          label="One-time job"
          blurb="Deep clean, floor scrub, move-out · crew × hours × $95 + extras · Net 15"
        />
      </div>
    </div>
  )
}
