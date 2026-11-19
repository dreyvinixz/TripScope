import { flightSearchRequestSchema, flightSearchResponseSchema, type FlightSearchRequest } from '../types/flights'

export async function searchFlights(input: FlightSearchRequest, signal?: AbortSignal) {
  const request = flightSearchRequestSchema.parse(input)
  const response = await fetch('/api/flights', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request), signal,
  })
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string'
      ? payload.error : 'Não foi possível buscar passagens agora.'
    throw new Error(message)
  }
  const parsed = flightSearchResponseSchema.safeParse(payload)
  if (!parsed.success) throw new Error('A resposta da busca veio em um formato inesperado.')
  return parsed.data
}
