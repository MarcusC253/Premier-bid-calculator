// ============================================================================
// Walkthrough booking page (/book) — edit wording and calendars here.
// ============================================================================
// calendarUrl = the GoHighLevel calendar's booking link
//   (GHL → Settings → Calendars → the calendar → Share → Scheduling link).
// Days and times are set on the GHL calendar, not here. While calendarUrl is
// empty, the page asks people to call instead of showing times.
// ============================================================================

// Client instant quote at /quote. Hidden Dec 2026 in favor of /book. true brings it back.
export const INSTANT_QUOTE_ON = false

export const WALKTHROUGH_TYPES = [
  {
    id: 'video',
    label: '10-minute video walkthrough',
    blurb: 'Show us around on your phone. Written quote the same day.',
    bestFor: 'Best for standard offices and clinics, up to about 4,000 sq ft.',
    steps: [
      'Pick a time. We email you a video link.',
      'Walk us through on your phone: lobby, hallways, restrooms, breakroom and work areas.',
      'We send your written quote the same day.',
    ],
    calendarUrl: 'https://api.leadconnectorhq.com/widget/booking/tMirsZOmb37tKjrCmq6N',
  },
  {
    id: 'in_person',
    label: 'In-person walkthrough',
    blurb: 'We come to you and see the space ourselves.',
    bestFor: 'Best for larger or multi-suite spaces, or floors that need extra work.',
    steps: [
      'Pick a time. We come to your building.',
      'Show us the space and tell us what matters most to you.',
      'We send your written quote within 24 hours.',
    ],
    calendarUrl: 'https://api.leadconnectorhq.com/widget/booking/qBdKMGYXhnAD4y5J4wxE',
  },
]

export const MEDICAL_NOTE = {
  title: 'Medical or dental office?',
  text: 'Please film before patients arrive or after you close, and keep charts and screens out of frame.',
}
