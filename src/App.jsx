import { useState, useMemo } from 'react'
import Wordmark from './components/Wordmark'
import ProgressBar from './components/ProgressBar'
import StepJobType from './components/StepJobType'
import StepContact from './components/StepContact'
import StepSchedule from './components/StepSchedule'
import StepFacilityType from './components/StepFacilityType'
import StepSquareFootage from './components/StepSquareFootage'
import StepRestroomsWaste from './components/StepRestroomsWaste'
import StepAreas from './components/StepAreas'
import StepCondition from './components/StepCondition'
import StepFrequency from './components/StepFrequency'
import StepCustomNotes from './components/StepCustomNotes'
import StepOneTimeJob from './components/StepOneTimeJob'
import StepOneTimeScope from './components/StepOneTimeScope'
import ProposalPreview from './components/ProposalPreview'
import { buildProposal } from './lib/proposal'
import { COMPANY, FACILITY_AREAS } from './config/pricing'

// Steps per job type. Both end on the proposal preview.
const STEPS = {
  recurring: ['job', 'contact', 'facility', 'sqft', 'restrooms', 'areas', 'condition', 'frequency', 'schedule', 'notes'],
  one_time: ['job', 'contact', 'onetime', 'onetime_scope', 'notes'],
}

const initialContact = {
  business_name: '',
  contact_name: '',
  site_address: '',
  contact_email: '',
  contact_phone: '',
}

const initialSchedule = { start_date: '', service_days: '' }

const initialFacility = {
  facility_type: '',
  sqft_carpet: 0,
  sqft_hard_floor: 0,
  restrooms: 0,
  trash_bins: 0,
  recycle_bins: 0,
  exam_rooms: 0,
  condition: '',
  frequency: '',
}

const initialRecurring = { priceOverride: '', suppliesOffered: false, suppliesPrice: '' }
const initialOneTime = { title: '', siteDescription: '', crew: 2, hours: '', extras: [], scope: { deep_clean: true } }

// One entry per area defined in pricing.js, all unchecked by default.
const initialAreas = FACILITY_AREAS.reduce((acc, area) => {
  acc[area.id] = { selected: false, quantity: 0 }
  return acc
}, {})

export default function App() {
  const [kind, setKind] = useState('')
  const [stepIdx, setStepIdx] = useState(0)
  const [contact, setContact] = useState(initialContact)
  const [schedule, setSchedule] = useState(initialSchedule)
  const [facility, setFacility] = useState(initialFacility)
  const [areas, setAreas] = useState(initialAreas)
  const [recurring, setRecurring] = useState(initialRecurring)
  const [oneTime, setOneTime] = useState(initialOneTime)
  const [customNotes, setCustomNotes] = useState('')
  const [errors, setErrors] = useState({})
  const [showResults, setShowResults] = useState(false)

  const steps = STEPS[kind] || ['job']
  const step = steps[stepIdx]
  const totalSteps = kind ? steps.length : STEPS.recurring.length

  const proposal = useMemo(() => {
    if (!showResults) return null
    return buildProposal({ kind, contact, schedule, facility, areas, customNotes, recurring, oneTime })
  }, [showResults, kind, contact, schedule, facility, areas, customNotes, recurring, oneTime])

  function validateStep(s) {
    const e = {}
    if (s === 'job' && !kind) e.job = 'Pick a job type'
    if (s === 'contact') {
      if (!contact.business_name?.trim()) e.business_name = 'Required'
      if (!contact.contact_name?.trim()) e.contact_name = 'Required'
      if (!contact.site_address?.trim()) e.site_address = 'Required'
      if (!contact.contact_email?.trim()) {
        e.contact_email = 'Required'
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.contact_email)) {
        e.contact_email = 'Enter a valid email'
      }
      if (!contact.contact_phone?.trim()) e.contact_phone = 'Required'
    }
    if (s === 'schedule') {
      const d = schedule.service_days?.trim() || ''
      if (!d || /^[\d\s×x]+$/i.test(d)) e.service_days = 'Type the days and time, e.g. "Wednesday and Friday evenings"'
      if (recurring.suppliesOffered && !(Number(recurring.suppliesPrice) > 0)) e.suppliesPrice = 'Enter the monthly price'
    }
    if (s === 'facility' && !facility.facility_type) e.facility_type = 'Pick a facility type'
    if (s === 'sqft') {
      const c = Number(facility.sqft_carpet) || 0
      const h = Number(facility.sqft_hard_floor) || 0
      if (c <= 0 && h <= 0) e.sqft_carpet = 'Enter at least one floor area'
    }
    if (s === 'areas' && !Object.values(areas).some((a) => a.selected)) {
      e.areas = 'Check at least one area for the Scope of Work'
    }
    if (s === 'condition' && !facility.condition) e.condition = 'Pick a condition'
    if (s === 'frequency' && !facility.frequency) e.frequency = 'Pick a frequency'
    if (s === 'onetime') {
      if (!oneTime.title?.trim()) e.title = 'Required'
      // Crew x hours is optional when the job is priced as post-construction (per sq ft).
      const pcPriced = oneTime.pc?.on && Number(oneTime.pc.sqft) > 0 && oneTime.pc.phases?.length
      if (!pcPriced && !(Number(oneTime.crew) > 0)) e.crew = 'Required'
      if (!pcPriced && !(Number(oneTime.hours) > 0)) e.hours = 'Required'
      if (oneTime.pc?.on && !(Number(oneTime.pc.sqft) > 0)) e.pc = 'Enter the square footage'
    }
    if (s === 'onetime_scope' && !Object.values(oneTime.scope || {}).some(Boolean)) {
      e.scope = 'Check at least one block'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleNext() {
    if (!validateStep(step)) return
    if (stepIdx < steps.length - 1) {
      setStepIdx(stepIdx + 1)
    } else {
      setShowResults(true)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleBack() {
    if (showResults) {
      setShowResults(false)
      setStepIdx(steps.length - 1)
      return
    }
    if (stepIdx > 0) setStepIdx(stepIdx - 1)
    setErrors({})
  }

  function handleRestart() {
    setKind('')
    setContact(initialContact)
    setSchedule(initialSchedule)
    setFacility(initialFacility)
    setAreas(initialAreas)
    setRecurring(initialRecurring)
    setOneTime(initialOneTime)
    setCustomNotes('')
    setStepIdx(0)
    setShowResults(false)
    setErrors({})
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function renderStep() {
    switch (step) {
      case 'job':
        return <StepJobType kind={kind} setKind={setKind} />
      case 'contact':
        return <StepContact contact={contact} setContact={setContact} errors={errors} />
      case 'schedule':
        return <StepSchedule facility={facility} schedule={schedule} setSchedule={setSchedule} recurring={recurring} setRecurring={setRecurring} errors={errors} />
      case 'facility':
        return <StepFacilityType facility={facility} setFacility={setFacility} />
      case 'sqft':
        return <StepSquareFootage facility={facility} setFacility={setFacility} errors={errors} />
      case 'restrooms':
        return <StepRestroomsWaste facility={facility} setFacility={setFacility} />
      case 'areas':
        return <StepAreas areas={areas} setAreas={setAreas} facility={facility} setFacility={setFacility} />
      case 'condition':
        return <StepCondition facility={facility} setFacility={setFacility} />
      case 'frequency':
        return <StepFrequency facility={facility} setFacility={setFacility} />
      case 'onetime':
        return <StepOneTimeJob oneTime={oneTime} setOneTime={setOneTime} schedule={schedule} setSchedule={setSchedule} errors={errors} />
      case 'onetime_scope':
        return <StepOneTimeScope oneTime={oneTime} setOneTime={setOneTime} errors={errors} />
      case 'notes':
        return <StepCustomNotes customNotes={customNotes} setCustomNotes={setCustomNotes} />
      default:
        return null
    }
  }

  const stepErrorMessage =
    errors.job ||
    errors.facility_type ||
    errors.condition ||
    errors.frequency ||
    errors.sqft_carpet ||
    errors.areas

  return (
    <div className="relative min-h-screen z-10">
      {/* Header */}
      <header className="px-5 sm:px-8 pt-6 pb-4 no-print">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <Wordmark />
          <a
            href={`tel:${COMPANY.phone.replace(/[^\d]/g, '')}`}
            className="hidden sm:block text-xs font-mono text-navy-400 hover:text-ink transition-colors"
          >
            {COMPANY.phone}
          </a>
        </div>
      </header>

      {/* Main content card */}
      <main className="px-4 sm:px-8 pb-20">
        <div className="max-w-2xl mx-auto">
          {!showResults && (
            <div className="mb-5 no-print">
              <ProgressBar current={stepIdx + 1} total={totalSteps} />
            </div>
          )}

          {!showResults ? (
            <div className="bg-white rounded-2xl shadow-card border border-navy-100 p-6 sm:p-8">
              {renderStep()}

              {stepErrorMessage && (
                <div className="mt-4 text-xs text-red-600">
                  {stepErrorMessage}
                </div>
              )}

              {/* Nav */}
              <div className="mt-8 pt-6 border-t border-navy-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={stepIdx === 0}
                  className="px-5 py-2.5 text-sm font-medium text-navy-500 hover:text-ink
                             disabled:text-navy-200 disabled:cursor-not-allowed transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-6 py-3 bg-ink text-white rounded-lg font-medium text-sm
                             hover:bg-navy-700 transition-colors shadow-card
                             flex items-center gap-2"
                >
                  {kind && stepIdx === steps.length - 1 ? 'Preview proposal' : 'Next'}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          ) : (
            <ProposalPreview proposal={proposal} formState={{ kind, contact, schedule, facility, areas, customNotes, recurring, oneTime }} recurring={recurring} setRecurring={setRecurring}
              onRestart={handleRestart} onBack={handleBack} />
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="px-5 sm:px-8 pb-8 no-print">
        <div className="max-w-2xl mx-auto pt-6 border-t border-navy-100 text-center">
          <div className="text-xs text-navy-400">
            {COMPANY.name} · {COMPANY.phone} · {COMPANY.email}
          </div>
        </div>
      </footer>
    </div>
  )
}
