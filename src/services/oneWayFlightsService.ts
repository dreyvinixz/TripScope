import { oneWayRequestSchema, oneWayResponseSchema, type OneWayResponse } from '../types/oneWayFlights'

export async function searchOneWayDate(origin: string, destination: string, date: string, signal: AbortSignal): Promise<OneWayResponse> {
  const input = oneWayRequestSchema.parse({ origin, destination, date })
  const response = await fetch('/api/flights-one-way', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.any([signal, AbortSignal.timeout(75000)]) })
  if (!response.ok) throw new Error(`Servidor de passagens indisponível (HTTP ${response.status}).`)
  let data: unknown
  try { data = await response.json() }
  catch { throw new Error('O servidor não retornou uma resposta de pesquisa válida. Inicie o projeto com npm run dev ou npm run preview.') }
  const parsed = oneWayResponseSchema.parse(data)
  if (parsed.date !== date || parsed.offers.some(offer => offer.date !== date || offer.origin !== input.origin || offer.destination !== input.destination)) {
    throw new Error('Resposta incompatível com a pesquisa.')
  }
  return parsed
}
