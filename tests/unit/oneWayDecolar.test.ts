import { describe, expect, it } from 'vitest'
import { oneWayDecolarUrl, parseOneWayDecolarCard } from '../../server/flights/oneWayDecolar'

describe('Decolar somente ida', () => {
  const query = { origin: 'POA', destination: 'MAB', date: '2026-12-03' }
  const card = 'IDA\nqui. 3 dez. 2026\nPOA\nPorto Alegre\nMAB\nMarabá\nLATAM\n1 Adulto\nR$1.222\nImpostos, taxas e encargos\nR$192\nCupom\n-R$97\nPreço final\nR$1.317\nComprar'

  it('valida rota, data, valor final e gera busca exata', () => {
    expect(parseOneWayDecolarCard(card, 'LATAM', query)).toMatchObject({
      ...query, airline: 'LATAM', seller: 'Decolar', priceCents: 131700,
      bookingUrl: 'https://www.decolar.com/shop/flights/results/oneway/POA/MAB/2026-12-03/1/0/0',
    })
    expect(() => oneWayDecolarUrl({ ...query, origin: 'PO/A' })).toThrow()
  })

  it('rejeita datas, rotas e preços não confirmados', () => {
    expect(parseOneWayDecolarCard(card.replace('3 dez.', '4 dez.'), 'LATAM', query)).toBeNull()
    expect(parseOneWayDecolarCard(card.replace('\nMAB\n', '\nREC\n'), 'LATAM', query)).toBeNull()
    expect(parseOneWayDecolarCard(card.replace('Preço final', 'Subtotal'), 'LATAM', query)).toBeNull()
    expect(parseOneWayDecolarCard(`${card}\nVOLTA`, 'LATAM', query)).toBeNull()
  })
})
