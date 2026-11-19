import { describe, expect, it } from 'vitest'
import { parseOneWayVoopterSeller } from '../../server/flights/oneWayVoopter'

const query = { origin: 'POA', destination: 'MAB', date: '2026-12-03' }
const url = 'https://www.voopter.com.br/passagens-aereas-de-porto-alegre/POA/para-maraba/MAB?origin-airport=POA&destination-airport=MAB&departure-date=2026-12-03&quantity-of-adults=1&quantity-of-children=0&quantity-of-babies=0&total-expected-requests=1'
const itinerary = '3/12 quinta 13:50 POA 2 paradas 10h 40min 00:30 MAB Ida: POA - MAB 03/12/2026, quinta Voo nº LA3161'

describe('oferta de ida do Voopter', () => {
  it('valida rota, data, preço do vendedor e link da busca exata', () => {
    expect(parseOneWayVoopterSeller(itinerary, 'R$ 1.356,74 VER NO SITE CVC VIAGENS', query, url)).toMatchObject({
      ...query, airline: 'LATAM', seller: 'CVC VIAGENS', priceCents: 135674, bookingUrl: url, source: 'Voopter',
    })
  })

  it('rejeita data, rota, vendedor, URL ou host incompatíveis', () => {
    expect(parseOneWayVoopterSeller(itinerary.replaceAll('3/12', '4/12').replace('03/12/2026', '04/12/2026'), 'R$ 1.356,74 VER NO SITE CVC', query, url)).toBeNull()
    expect(parseOneWayVoopterSeller(itinerary, 'R$ 1.356,74 VER NO SITE CVC', query, url.replace('destination-airport=MAB', 'destination-airport=REC'))).toBeNull()
    expect(parseOneWayVoopterSeller(itinerary, 'R$ 1.356,74 VER NO SITE CVC', query, url.replace('voopter.com.br', 'example.com'))).toBeNull()
    expect(parseOneWayVoopterSeller(itinerary, 'R$ 1.356,74', query, url)).toBeNull()
    expect(parseOneWayVoopterSeller(itinerary, 'R$ 0,00 VER NO SITE CVC', query, url)).toBeNull()
  })

  it('usa o código do voo para identificar a companhia', () => {
    expect(parseOneWayVoopterSeller(itinerary.replace('LA3161', 'G31234'), 'R$ 1.356,74 VER NO SITE CVC', query, url)?.airline).toBe('GOL')
  })
})
