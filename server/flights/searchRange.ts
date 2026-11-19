import type { FlightQuery } from './ourtrip.ts'

export type SearchAttempt<T> =
  | { query: FlightQuery; status: 'success'; offers: T[] }
  | { query: FlightQuery; status: 'empty' | 'error' | 'cancelled'; offers: [] }

/** Each query remains independently visible, including failures and cancellation. */
export async function searchFlightRange<T>(
  queries: FlightQuery[],
  collect: (query: FlightQuery, signal: AbortSignal) => Promise<T[]>,
  signal: AbortSignal,
  concurrency = 2,
): Promise<SearchAttempt<T>[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 2 || queries.length > 49) {
    throw new Error('Limite de busca inválido')
  }
  const attempts: SearchAttempt<T>[] = queries.map(query => ({ query, status: 'cancelled', offers: [] }))
  let next = 0
  async function worker(): Promise<void> {
    while (next < queries.length) {
      const index = next++
      const query = queries[index]
      if (signal.aborted) { attempts[index] = { query, status: 'cancelled', offers: [] }; continue }
      try {
        const offers = await collect(query, signal)
        attempts[index] = signal.aborted ? { query, status: 'cancelled', offers: [] }
          : offers.length ? { query, status: 'success', offers } : { query, status: 'empty', offers: [] }
      } catch {
        attempts[index] = { query, status: signal.aborted ? 'cancelled' : 'error', offers: [] }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queries.length) }, () => worker()))
  return attempts
}
