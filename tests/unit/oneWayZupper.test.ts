import { describe, expect, it } from 'vitest'
import { oneWayZupperUrl, parseOneWayZupperGroup } from '../../server/flights/oneWayZupper'

describe('Zupper somente ida', () => {
  const query = { origin: 'POA', destination: 'MAB', date: '2026-12-03' }
  const group = `Ida\nDe: POA - Porto Alegre - Para: MAB - Maraba\nSaída\n13:50\nChegada\n00:30 +1\n1 Adulto\nTarifa por adulto\nR$ 1.532,90\nTaxas e impostos\nR$ 63,69\nTOTAL A PAGAR\nR$ 1.596,59\nEm até 18x com juros no cartão de crédito`

  it('monta uma busca direta de ida com aeroporto e data exatos', () => {
    const url = new URL(oneWayZupperUrl(query))
    expect(url.origin + url.pathname).toBe('https://zupper.com.br/resultados')
    expect(url.searchParams.get('type')).toBe('oneWay')
    expect(JSON.parse(url.searchParams.get('slices') ?? '')).toEqual([{ originAirport: 'POA', destinationAirport: 'MAB', departureDate: '2026-12-03' }])
  })

  it('valida rota, passageiro, taxas e total do grupo de voos', () => {
    expect(parseOneWayZupperGroup(group, 'LA', query)).toMatchObject({ ...query, airline: 'LATAM', priceCents: 159659 })
    expect(parseOneWayZupperGroup(group, 'G3', query)?.airline).toBe('GOL')
  })

  it('ignora grupo sem taxas, adulto, rota ou total conferível', () => {
    expect(parseOneWayZupperGroup(group.replace('Taxas e impostos\nR$ 63,69\n', ''), 'LA', query)).toBeNull()
    expect(parseOneWayZupperGroup(group.replace('R$ 1.596,59', 'R$ 1.596'), 'LA', query)).toBeNull()
    expect(parseOneWayZupperGroup(group.replace('Para: MAB', 'Para: REC'), 'LA', query)).toBeNull()
  })
})
