import { describe, expect, it } from 'vitest'
import { oneWayDates } from '../../server/flights/oneWayRange'

describe('intervalo de embarque somente de ida', () => {
  it('aceita um dia e 31 dias, mas rejeita 32 dias', () => {
    expect(oneWayDates('2026-12-03', '2026-12-03', '2026-11-19')).toHaveLength(1)
    expect(oneWayDates('2026-12-03', '2026-12-04', '2026-11-19')).toHaveLength(2)
    expect(oneWayDates('2026-12-01', '2026-12-31', '2026-11-19')).toHaveLength(31)
    expect(() => oneWayDates('2026-12-01', '2027-01-01', '2026-11-19')).toThrow('tem 32 dias')
  })
  it('inclui cada dia entre 3 e 23 de dezembro', () => {
    const dates = oneWayDates('2026-12-03', '2026-12-23', '2026-11-19')
    expect(dates).toHaveLength(21)
    expect(dates[0]).toBe('2026-12-03')
    expect(dates[20]).toBe('2026-12-23')
    expect(new Set(dates).size).toBe(21)
  })
  it('rejeita datas inválidas, invertidas e intervalos excessivos', () => {
    expect(() => oneWayDates('2026-02-30', '2026-03-01', '2026-01-01')).toThrow()
    expect(() => oneWayDates('2026-12-23', '2026-12-03', '2026-11-19')).toThrow()
    expect(() => oneWayDates('2026-12-01', '2027-01-02', '2026-11-19')).toThrow()
  })
})
