import { describe, expect, it } from 'vitest'
import { flightDateRange } from '../../server/flights/dateRange'

const query = { origin: 'CGH', destination: 'SDU', departure: '2027-01-01', inbound: '2027-01-04' }

describe('intervalo de busca de passagens', () => {
  it('varia ida e volta independentemente e atravessa o ano', () => {
    const dates = flightDateRange(query, 1, '2026-12-01')
    expect(dates).toHaveLength(9)
    expect(dates[0]).toMatchObject({ departure: '2026-12-31', inbound: '2027-01-03' })
    expect(dates.at(-1)).toMatchObject({ departure: '2027-01-02', inbound: '2027-01-05' })
  })
  it('elimina dias passados e volta anterior à ida', () => {
    const dates = flightDateRange({ ...query, inbound: '2027-01-01' }, 1, '2027-01-01')
    expect(dates.map(({ departure, inbound }) => [departure, inbound])).toEqual([
      ['2027-01-01', '2027-01-01'], ['2027-01-01', '2027-01-02'], ['2027-01-02', '2027-01-02'],
    ])
  })
  it('recusa datas inválidas e intervalos excessivos', () => {
    expect(() => flightDateRange({ ...query, departure: '2027-02-30' }, 0, '2026-12-01')).toThrow()
    expect(() => flightDateRange(query, 4, '2026-12-01')).toThrow()
    expect(() => flightDateRange(query, 1, '2027-01-02')).toThrow()
  })
})
