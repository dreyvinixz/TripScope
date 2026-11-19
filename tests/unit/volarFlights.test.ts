import { describe, expect, it } from 'vitest'
import { parseVolarCard } from '../../server/flights/volar'

const query = { origin: 'CGH', destination: 'SDU', departure: '2027-02-17', inbound: '2027-02-23' }
const card = `Apenas bagagem de mão
IDA
qua, 17 de fev.
Azul Airlines
20:10
CGH
1h 00m
Direto
21:10
SDU
VOLTA
ter, 23 de fev.
Azul Airlines
17:00
SDU
1h 15m
Direto
18:15
CGH
PREÇO
632 BRL
por pessoa · 1 agência
Ver oferta
Ver detalhes`

describe('coletor experimental Volar', () => {
  it('preserva preço exibido e informa que impostos não foram confirmados', () => {
    expect(parseVolarCard(card, query)).toMatchObject({ source: 'Volar', airline: 'Azul Airlines', displayedPrice: '632', taxes: 'unknown', ...query })
  })
  it('recusa aeroportos próximos na ida e também na volta', () => {
    expect(parseVolarCard(card.replace('CGH', 'VCP'), query)).toBeNull()
    expect(parseVolarCard(card.replace('17:00\nSDU', '17:00\nGIG'), query)).toBeNull()
    expect(parseVolarCard(card.replace('18:15\nCGH', '18:15\nVCP'), query)).toBeNull()
  })
  it('recusa datas e moeda diferentes', () => {
    expect(parseVolarCard(card, { ...query, inbound: '2027-02-24' })).toBeNull()
    expect(parseVolarCard(card.replace('632 BRL', '632 USD'), query)).toBeNull()
  })
})
