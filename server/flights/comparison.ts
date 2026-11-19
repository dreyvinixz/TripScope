import { z } from 'zod'
import type { FlightQuery } from './ourtrip.ts'

// Only a quote tied to a checked seller link and an all-in price is comparable.
export const comparableOfferSchema = z.object({
  source: z.string().min(1).max(100),
  seller: z.string().min(1).max(100),
  origin: z.string().regex(/^[A-Z]{3}$/),
  destination: z.string().regex(/^[A-Z]{3}$/),
  departure: z.iso.date(),
  inbound: z.iso.date(),
  airline: z.string().min(1).max(100),
  priceCents: z.number().int().positive().safe(),
  currency: z.literal('BRL'),
  taxesIncluded: z.literal(true),
  paymentMethod: z.enum(['pix', 'card']),
  bookingUrl: z.url().refine(value => {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  }),
  purchaseSummaryVerified: z.literal(true),
  linkScope: z.enum(['offer', 'search']),
  observedAt: z.iso.datetime(),
})
export type ComparableOffer = z.infer<typeof comparableOfferSchema>

export interface SourceAttempt {
  source: string
  query: FlightQuery
  status: 'success' | 'empty' | 'error' | 'cancelled' | 'unsupported'
  coverage: 'complete' | 'partial'
  offers: unknown[]
}

function key(source: string, query: FlightQuery): string {
  return JSON.stringify([source, query.origin, query.destination, query.departure, query.inbound])
}

/** Never declares a lowest price if any requested source/date is missing or failed. */
export function compareVerifiedOffers(sources: string[], queries: FlightQuery[], attempts: SourceAttempt[], paymentMethod: 'pix' | 'card'): {
  complete: boolean
  best: ComparableOffer | null
  missing: number
} {
  if (!sources.length || !queries.length || new Set(sources).size !== sources.length) {
    return { complete: false, best: null, missing: 0 }
  }
  const expected = new Set(sources.flatMap(source => queries.map(query => key(source, query))))
  if (expected.size !== sources.length * queries.length) return { complete: false, best: null, missing: 0 }
  const seen = new Set<string>()
  const offers: ComparableOffer[] = []
  let invalid = false
  for (const attempt of attempts) {
    const attemptKey = key(attempt.source, attempt.query)
    if (!expected.has(attemptKey) || seen.has(attemptKey)) { invalid = true; continue }
    seen.add(attemptKey)
    if (attempt.coverage !== 'complete' || (attempt.status !== 'success' && attempt.status !== 'empty')) { invalid = true; continue }
    if ((attempt.status === 'empty' && attempt.offers.length) || (attempt.status === 'success' && !attempt.offers.length)) invalid = true
    for (const raw of attempt.offers) {
      const parsed = comparableOfferSchema.safeParse(raw)
      if (!parsed.success || parsed.data.paymentMethod !== paymentMethod || parsed.data.source !== attempt.source || key(parsed.data.source, parsed.data) !== attemptKey) {
        invalid = true
      } else offers.push(parsed.data)
    }
  }
  const missing = expected.size - seen.size
  const complete = !invalid && missing === 0
  return { complete, best: complete ? offers.reduce<ComparableOffer | null>((best, offer) => !best || offer.priceCents < best.priceCents ? offer : best, null) : null, missing }
}
