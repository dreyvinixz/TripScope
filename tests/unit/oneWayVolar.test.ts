import { describe, expect, it } from 'vitest'
import { oneWayVolarUrl, parseOneWayVolarCard } from '../../server/flights/oneWayVolar'

const query = { origin: 'POA', destination: 'MAB', date: '2026-12-03' }
const card = `Apenas bagagem de mão
IDA
qui, 3 de dez.
LATAM Chile
13:50
POA
10h 40m
2 conexões
3h 35m em São Paulo · 1h 40m em Brasília
00:30+1
MAB
PREÇO
1361 BRL
por pessoa · 4 agências
Ver oferta
Ver detalhes e 4 ofertas`
const sellerUrl = 'https://city.travel/avia/partner2/POA/MAB/E/03.12.2026/0/1-0-0/opaque-token?rt=RTAMAB&cur=BRL'

describe('busca somente ida do Volar', () => {
  it('cria uma busca de ida e valida preço, rota, data e vendedor', () => {
    expect(new URL(oneWayVolarUrl(query)).searchParams.toString()).toBe('from=POA&to=MAB&depart=2026-12-03&adults=1&cabin=Y')
    expect(parseOneWayVolarCard(card, query, sellerUrl)).toMatchObject({
      ...query, airline: 'LATAM Chile', seller: 'City.Travel', priceCents: 136100, bookingUrl: sellerUrl, source: 'Volar',
    })
    expect(parseOneWayVolarCard(card, query, 'https://pt.trip.com/flights/Transfer?acity=MAB&dcity=POA&ddate=2026-12-03&flighttype=S&curr=BRL')?.seller).toBe('Trip.com')
  })

  it('rejeita rota, data, ida e host de vendedor incompatíveis', () => {
    expect(parseOneWayVolarCard(card.replace('3 de dez.', '4 de dez.'), query, sellerUrl)).toBeNull()
    expect(parseOneWayVolarCard(card, query, sellerUrl.replace('03.12.2026', '04.12.2026'))).toBeNull()
    expect(parseOneWayVolarCard(`${card}\nVOLTA`, query, sellerUrl)).toBeNull()
    expect(parseOneWayVolarCard(card, query, sellerUrl.replace('city.travel', 'city-example.travel'))).toBeNull()
    expect(parseOneWayVolarCard(card, query, sellerUrl.replace('/POA/MAB/', '/POA/REC/'))).toBeNull()
    expect(parseOneWayVolarCard(card, query, 'https://pt.trip.com/flights/Transfer?acity=POA&dcity=MAB&ddate=2026-12-03&flighttype=S')).toBeNull()
  })
})
