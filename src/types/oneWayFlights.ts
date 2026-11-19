import { z } from 'zod'

export const oneWayRequestSchema = z.object({
  origin: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  destination: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  date: z.iso.date(),
}).refine(value => value.origin !== value.destination, 'Origem e destino devem ser diferentes.')

export const oneWayResponseSchema = z.object({
  date: z.iso.date(), status: z.enum(['success', 'empty', 'error']), message: z.string(),
  offers: z.array(z.object({
    origin: z.string(), destination: z.string(), date: z.iso.date(), airline: z.string(), seller: z.string().min(1).optional(),
    source: z.enum(['Google Flights', 'Zupper', 'MaxMilhas', '123milhas', 'OurTrip', 'Voopter', 'Volar', 'GOL', 'Decolar']), priceCents: z.number().int().positive(), bookingUrl: z.url(),
  }).refine(offer => {
    const url = new URL(offer.bookingUrl)
    const hosts = { 'Google Flights': ['www.google.com'], Zupper: ['zupper.com.br'], MaxMilhas: ['www.maxmilhas.com.br'],
      '123milhas': ['123milhas.com'], OurTrip: ['ourtrip.com.br'], Voopter: ['www.voopter.com.br'],
      Volar: ['trip.com', 'kiwi.com', 'wowtickets.com', 'enuygun.com', 'gotogate.com', 'flightnetwork.com', 'esky.com', 'turna.com', 'kupibilet.ru', 'city.travel', 'tickets.com'],
      GOL: ['voegol.com.br'], Decolar: ['www.decolar.com'] }
    const hostAllowed = hosts[offer.source].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))
    return url.protocol === 'https:' && !url.username && !url.password && hostAllowed
  })), sources: z.array(z.object({ name: z.string(), status: z.enum(['success', 'empty', 'error']) })),
})
export type OneWayResponse = z.infer<typeof oneWayResponseSchema>
export type OneWayOffer = OneWayResponse['offers'][number]
