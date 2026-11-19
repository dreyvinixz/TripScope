import { z } from 'zod'

export const flightSearchRequestSchema = z.object({
  origin: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use o código IATA do aeroporto, como GRU.'),
  destination: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use o código IATA do aeroporto, como REC.'),
  departure: z.iso.date(), inbound: z.iso.date(), flexibilityDays: z.number().int().min(0).max(3),
}).refine(value => value.origin !== value.destination, { message: 'Origem e destino devem ser diferentes.' })
  .refine(value => value.inbound >= value.departure, { message: 'A volta deve ser na mesma data ou depois da ida.' })

export type FlightSearchRequest = z.infer<typeof flightSearchRequestSchema>

export const flightSearchResponseSchema = z.object({
  request: flightSearchRequestSchema,
  startedAt: z.iso.datetime(), finishedAt: z.iso.datetime(),
  sources: z.array(z.object({ id: z.string(), name: z.string(),
    status: z.enum(['success', 'empty', 'error', 'blocked', 'not_checked']),
    checkedDates: z.number().int().nonnegative(), requestedDates: z.number().int().nonnegative(), message: z.string() })),
  offers: z.array(z.object({
    id: z.string(), source: z.string(), sourceName: z.string(), seller: z.string(), origin: z.string(), destination: z.string(),
    departure: z.iso.date(), inbound: z.iso.date(), airline: z.string(), priceCents: z.number().int().positive(),
    currency: z.literal('BRL'), paymentMethod: z.string(), taxesIncluded: z.boolean(), bookingUrl: z.url().refine(value => {
      const url = new URL(value)
      return url.protocol === 'https:' && ['ourtrip.com.br', '123milhas.com', 'www.maxmilhas.com.br'].includes(url.hostname)
    }),
    purchaseSummaryVerified: z.boolean(), observedAt: z.iso.datetime(), coverage: z.literal('partial'),
  })),
  coverage: z.literal('partial'), note: z.string(),
})

export type FlightSearchResponse = z.infer<typeof flightSearchResponseSchema>
