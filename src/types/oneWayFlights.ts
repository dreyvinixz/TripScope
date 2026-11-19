import { z } from 'zod'

export const oneWayRequestSchema = z.object({
  origin: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  destination: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  date: z.iso.date(),
}).refine(value => value.origin !== value.destination, 'Origem e destino devem ser diferentes.')

export const oneWayResponseSchema = z.object({
  date: z.iso.date(), status: z.enum(['success', 'empty', 'error']), message: z.string(),
  offers: z.array(z.object({
    origin: z.string(), destination: z.string(), date: z.iso.date(), airline: z.string(),
    source: z.enum(['MaxMilhas', '123milhas', 'OurTrip']), priceCents: z.number().int().positive(), bookingUrl: z.url(),
  }).refine(offer => {
    const url = new URL(offer.bookingUrl)
    const hosts = { MaxMilhas: 'www.maxmilhas.com.br', '123milhas': '123milhas.com', OurTrip: 'ourtrip.com.br' }
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname === hosts[offer.source]
  })), sources: z.array(z.object({ name: z.string(), status: z.enum(['success', 'empty', 'error']) })),
})
export type OneWayResponse = z.infer<typeof oneWayResponseSchema>
