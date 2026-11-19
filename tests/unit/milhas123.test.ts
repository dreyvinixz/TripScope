import { describe, expect, it } from 'vitest'
import { milhas123SearchUrl, parseMilhas123Card, parseMilhas123Checkout } from '../../server/flights/milhas123'

const query = { origin: 'GRU', destination: 'REC', departure: '2027-02-17', inbound: '2027-02-23' }
const card = `Ida
Qua, 17/02/2027
AZUL
voo AD-4064
10:45
GRU
Direto
13:55
REC
Mais voos
Volta
Ter, 23/02/2027
AZUL
voo AD-4153
02:25
REC
Direto
05:40
GRU
Total no Pix
R$ 827
Comprar`
const checkout = `Revise seu pedido
Ida
GRU
REC
AZUL | Voo AD-4064
Saída: São Paulo | qua, 17 fev 27
Volta
REC
GRU
AZUL | Voo AD-4153
Saída: Recife | ter, 23 fev 27
Resumo financeiro
1 adulto
Taxas e encargos
R$ 192,64
Total
No Pix
R$ 826,63
Continuar`

describe('coletor experimental 123milhas', () => {
  it('usa o formato de datas aceito pela busca da página', () => {
    const url = new URL(milhas123SearchUrl(query))
    expect(url.searchParams.get('ida')).toBe('17-02-2027')
    expect(url.searchParams.get('volta')).toBe('23-02-2027')
  })
  it('extrai voos da seleção padrão e o total exato no Pix com taxas do checkout', () => {
    const candidate = parseMilhas123Card(card, query)
    expect(candidate).toMatchObject({ airline: 'AZUL', outboundFlight: 'AD4064', inboundFlight: 'AD4153' })
    if (!candidate) return
    expect(parseMilhas123Checkout(checkout, candidate)).toMatchObject({ priceCents: 82663, paymentMethod: 'pix', taxesIncluded: true, linkScope: 'search' })
  })
  it('recusa datas, aeroportos, voos ou totais divergentes', () => {
    expect(parseMilhas123Card(card, { ...query, departure: '2027-02-18' })).toBeNull()
    const candidate = parseMilhas123Card(card, query)
    if (!candidate) throw new Error('Fixture inválida')
    expect(parseMilhas123Checkout(checkout.replace('AD-4153', 'AD-9999'), candidate)).toBeNull()
    expect(parseMilhas123Checkout(checkout.replace('Taxas e encargos', ''), candidate)).toBeNull()
    expect(parseMilhas123Checkout(checkout.replace('No Pix', 'No cartão'), candidate)).toBeNull()
    expect(parseMilhas123Checkout(checkout.replace('REC\nGRU', 'REC\nCGH'), candidate)).toBeNull()
  })
  it('aceita código de companhia aérea com dígito', () => {
    const gol = card.replaceAll('AZUL', 'GOL').replace('AD-4064', 'G3-1020').replace('AD-4153', 'G3-1015')
    expect(parseMilhas123Card(gol, query)).toMatchObject({ airline: 'GOL', outboundFlight: 'G31020', inboundFlight: 'G31015' })
  })
})
