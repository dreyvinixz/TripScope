import { describe, expect, it } from 'vitest'
import { cheapestGoogleOffersByAirline, oneWayGoogleFlightsUrl, parseOneWayGoogleCard } from '../../server/flights/oneWayGoogle'

describe('Google Flights somente ida', () => {
  const query = { origin: 'POA', destination: 'MAB', date: '2026-12-03' }

  it('monta link da busca com rota e data exatas', () => {
    expect(oneWayGoogleFlightsUrl(query)).toBe('https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI2LTEyLTAzagcIARIDUE9BcgcIARIDTUFCQAFIAXABggELCP___________wGYAQI&hl=pt-BR&curr=BRL')
  })

  it('normaliza companhia, trecho e preço exibidos pelo site', () => {
    expect(parseOneWayGoogleCard('10:35\n–\n23:10\nGol\n12h 35 min\nPOA–MAB\n2 paradas\nCGH, BSB\nR$ 1.224', query))
      .toMatchObject({ ...query, airline: 'Gol', priceCents: 122400, bookingUrl: oneWayGoogleFlightsUrl(query) })
    expect(parseOneWayGoogleCard('12:00\nLATAM\nPOA–MAB\nR$ 1.099,90', query)?.priceCents).toBe(109990)
  })

  it('rejeita cards de outra rota ou sem preço', () => {
    expect(parseOneWayGoogleCard('10:35\nGol\nPOA–REC\nR$ 1.224', query)).toBeNull()
    expect(parseOneWayGoogleCard('10:35\nGol\nPOA–MAB\n2 paradas', query)).toBeNull()
  })

  it('mantém a menor tarifa por companhia para a rota exata', () => {
    const offers = cheapestGoogleOffersByAirline([
      '10:35\nGol\nPOA–MAB\nR$ 1.500',
      '10:35\nGol\nPOA–MAB\nR$ 1.224',
      '12:00\nLATAMOperado por Latam Airlines Brasil\nPOA–MAB\nR$ 1.825',
      '12:00\nAzul\nPOA–REC\nR$ 900',
    ], query)
    expect(offers.map(({ airline, priceCents }) => ({ airline, priceCents }))).toEqual([
      { airline: 'Gol', priceCents: 122400 },
      { airline: 'LATAM', priceCents: 182500 },
    ])
  })
})
