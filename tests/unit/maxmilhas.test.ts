import { describe, expect, it } from 'vitest'
import { maxMilhasSearchUrl, parseMaxMilhasCard, parseMaxMilhasCheckout } from '../../server/flights/maxmilhas'

const query = { origin: 'GRU', destination: 'REC', departure: '2027-02-17', inbound: '2027-02-23' }
const card = `Ida - Quarta 17/02/27
Azul
GRU
16:40
3h0m
Direto
REC
19:40
Detalhes
Volta - Terça 23/02/27
Azul
REC
02:25
3h15m
Direto
GRU
05:40
Detalhes
No PIX
Taxas e encargos
R$ 224,76
Valor total
R$ 815,70
Comprar`
const checkout = `Detalhes dos voos
Ida e volta , 1 Adulto
Ida •
17 Fevereiro 2027
16:40
GRU - Aeroporto Internacional
Azul • AD5092
19:40
REC - Aeroporto
Volta •
23 Fevereiro 2027
02:25
REC - Aeroporto
Azul • AD4153
05:40
GRU - Aeroporto Internacional
Sua compra
Taxa de embarque
R$ 96,29
Taxa de emissão
R$ 128,47
Desconto: no PIX
– R$ 51,39
Valor total
R$ 815,70
Comprar agora`

describe('coletor experimental MaxMilhas', () => {
  it('constrói a rota de busca com datas explícitas', () => {
    expect(maxMilhasSearchUrl(query)).toContain('/RT/GRU/REC/2027-02-17/2027-02-23/')
  })
  it('confere voos e total no Pix incluindo taxas no resumo', () => {
    const candidate = parseMaxMilhasCard(card, query)
    expect(candidate).toMatchObject({ outAirline: 'Azul', backAirline: 'Azul', priceCents: 81570, outDeparture: '16:40', backArrival: '05:40' })
    if (!candidate) return
    expect(parseMaxMilhasCheckout(checkout, candidate)).toMatchObject({ source: 'MaxMilhas', priceCents: 81570, paymentMethod: 'pix', linkScope: 'search' })
  })
  it('rejeita datas, voos, taxas ou preços inconsistentes', () => {
    expect(parseMaxMilhasCard(card, { ...query, inbound: '2027-02-24' })).toBeNull()
    const candidate = parseMaxMilhasCard(card, query)
    if (!candidate) throw new Error('Fixture inválida')
    expect(parseMaxMilhasCheckout(checkout.replace('05:40', '06:40'), candidate)).toBeNull()
    expect(parseMaxMilhasCheckout(checkout.replace('815,70', '815,71'), candidate)).toBeNull()
    expect(parseMaxMilhasCheckout(checkout.replace('Taxa de emissão', ''), candidate)).toBeNull()
  })
  it('preserva companhias distintas para cada trecho', () => {
    const candidate = parseMaxMilhasCard(card.replace('Volta - Terça 23/02/27\nAzul', 'Volta - Terça 23/02/27\nGOL'), query)
    expect(candidate).toMatchObject({ outAirline: 'Azul', backAirline: 'GOL' })
    if (!candidate) return
    expect(parseMaxMilhasCheckout(checkout.replace('Azul • AD4153', 'GOL • G31234'), candidate)).not.toBeNull()
  })
})
