import type { FlightQuery } from './ourtrip.ts'

function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Data inválida')
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Data inválida')
  return date
}

function shiftDate(value: Date, days: number): string {
  return new Date(value.getTime() + days * 86400000).toISOString().slice(0, 10)
}

/** Independently varies departure and return; excludes past and inverted trips. */
export function flightDateRange(query: FlightQuery, flexibilityDays: number, today: string): FlightQuery[] {
  if (!Number.isInteger(flexibilityDays) || flexibilityDays < 0 || flexibilityDays > 3) throw new Error('Flexibilidade inválida')
  const departure = parseDate(query.departure)
  const inbound = parseDate(query.inbound)
  parseDate(today)
  if (query.departure < today || query.inbound < query.departure) throw new Error('Datas da viagem inválidas')
  const result: FlightQuery[] = []
  for (let out = -flexibilityDays; out <= flexibilityDays; out++) {
    const dateOut = shiftDate(departure, out)
    for (let back = -flexibilityDays; back <= flexibilityDays; back++) {
      const dateBack = shiftDate(inbound, back)
      if (dateOut >= today && dateBack >= dateOut) result.push({ ...query, departure: dateOut, inbound: dateBack })
    }
  }
  return result
}
