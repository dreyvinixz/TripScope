import { describe, expect, it } from 'vitest'
import { matchesOurTripSummary, ourTripSearchUrl, parseOurTripCard } from '../../server/flights/ourtrip'

const query = { origin: 'CGH', destination: 'SDU', departure: '2027-02-17', inbound: '2027-02-23' }
const card = `Azul Linhas Aéreas
Ida e volta · 1
Ida
· quarta-feira, 17 de fevereiro de 2027
16:30
CGH
Direto (1h00)
17:30
SDU
Volta
· terça-feira, 23 de fevereiro de 2027
18:10
SDU
Direto (1h10)
19:20
CGH
Total
R$ 1.677,79
Taxas incluídas
Selecionar`

describe('coletor experimental OurTrip', () => {
  it('preserva rota e datas no link de pesquisa do vendedor', () => {
    const url = new URL(ourTripSearchUrl(query))
    expect(url.hostname).toBe('ourtrip.com.br')
    expect(url.searchParams.get('origin')).toBe('CGH')
    expect(url.searchParams.get('departureDate')).toBe('2027-02-17')
    expect(url.searchParams.get('returnDate')).toBe('2027-02-23')
  })
  it('normaliza o preço total com taxas e identifica o vendedor', () => {
    expect(parseOurTripCard(card, query)).toMatchObject({ source: 'OurTrip', airline: 'Azul Linhas Aéreas', priceCents: 167779, currency: 'BRL', ...query })
  })
  it('recusa valores sem taxas e cartões que não correspondem à consulta', () => {
    expect(parseOurTripCard(card.replace('Taxas incluídas', ''), query)).toBeNull()
    expect(parseOurTripCard(card, { ...query, inbound: '2027-02-24' })).toBeNull()
    expect(parseOurTripCard(card, { ...query, origin: 'GRU' })).toBeNull()
    expect(parseOurTripCard(card.replace('R$ 1.677,79', 'US$ 100'), query)).toBeNull()
  })
  it('confere preço, rota, datas e horários no resumo do vendedor', () => {
    const offer = parseOurTripCard(card, query)
    expect(offer).not.toBeNull()
    if (!offer) return
    const summary = `Sua compra
1 passageiro
Econômica
Ida
17 de fev, 2027
CGH
SDU
Azul
16:30 - 17:30
Volta
23 de fev, 2027
SDU
CGH
Azul
18:10 - 19:20
Total
R$ 1.677,79
Taxas incluídas
Finalizar compra`
    expect(matchesOurTripSummary(summary, offer)).toBe(true)
    expect(matchesOurTripSummary(summary.replace('1.677,79', '1.678,79'), offer)).toBe(false)
    expect(matchesOurTripSummary(summary.replace('18:10', '19:10'), offer)).toBe(false)
    expect(matchesOurTripSummary(summary.replaceAll('Azul', 'Outra companhia'), offer)).toBe(false)
    expect(matchesOurTripSummary(summary.replaceAll('Azul', 'Light'), offer, ['Azul', 'Azul'])).toBe(true)
    expect(matchesOurTripSummary(summary.replaceAll('Azul', 'Light'), offer, ['Azul', 'Gol'])).toBe(false)
    expect(matchesOurTripSummary(summary.replace('23 de fev, 2027', '24 de fev, 2027'), offer)).toBe(false)
  })
})
