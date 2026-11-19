import { describe, expect, it, vi } from 'vitest'
import { searchFlightRange } from '../../server/flights/searchRange'
import type { FlightQuery, ObservedFlight } from '../../server/flights/ourtrip'

const query: FlightQuery = { origin: 'CGH', destination: 'SDU', departure: '2027-02-17', inbound: '2027-02-23' }
const offer: ObservedFlight = { ...query, source: 'OurTrip', airline: 'Azul', priceCents: 10000, currency: 'BRL', details: 'trecho', searchUrl: 'https://ourtrip.com.br/busca' }

describe('orquestração da busca de passagens', () => {
  it('mantém falhas e buscas vazias separadas de ofertas válidas', async () => {
    const collect = vi.fn().mockResolvedValueOnce([offer]).mockRejectedValueOnce(new Error('indisponível')).mockResolvedValueOnce([])
    const attempts = await searchFlightRange([query, query, query], collect, new AbortController().signal)
    expect(attempts.map(attempt => attempt.status)).toEqual(['success', 'error', 'empty'])
    expect(attempts[0].offers).toEqual([offer])
  })
  it('não inicia consultas adicionais após cancelamento', async () => {
    const controller = new AbortController()
    const collect = vi.fn().mockImplementation(() => { controller.abort(); return Promise.resolve([offer]) })
    const attempts = await searchFlightRange([query, query], collect, controller.signal, 1)
    expect(collect).toHaveBeenCalledTimes(1)
    expect(attempts.map(attempt => attempt.status)).toEqual(['cancelled', 'cancelled'])
  })
  it('recusa concorrência não suportada', async () => {
    await expect(searchFlightRange([query], () => Promise.resolve([]), new AbortController().signal, 3)).rejects.toThrow()
  })
})
