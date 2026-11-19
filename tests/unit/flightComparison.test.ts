import { describe, expect, it } from 'vitest'
import { compareVerifiedOffers, type SourceAttempt } from '../../server/flights/comparison'

const query = { origin: 'CGH', destination: 'SDU', departure: '2027-02-17', inbound: '2027-02-23' }
const quote = { ...query, source: 'fonte A', seller: 'vendedor A', airline: 'Azul', priceCents: 67779, currency: 'BRL', taxesIncluded: true,
  bookingUrl: 'https://example.com/compra', purchaseSummaryVerified: true, paymentMethod: 'pix', linkScope: 'search', observedAt: '2026-11-19T12:00:00Z' }
const attempt: SourceAttempt = { source: 'fonte A', query, status: 'success', coverage: 'complete', offers: [quote] }

describe('comparação verificada de passagens', () => {
  it('seleciona menor preço somente após completar as fontes e datas solicitadas', () => {
    const other = { ...attempt, source: 'fonte B', offers: [{ ...quote, source: 'fonte B', priceCents: 60000 }] }
    expect(compareVerifiedOffers(['fonte A', 'fonte B'], [query], [attempt, other], 'pix')).toMatchObject({ complete: true, best: { source: 'fonte B', priceCents: 60000 }, missing: 0 })
    expect(compareVerifiedOffers(['fonte A', 'fonte B'], [query], [attempt], 'pix')).toEqual({ complete: false, best: null, missing: 1 })
  })
  it('não declara melhor preço se alguma fonte falhar, repetir ou trouxer dados não verificados', () => {
    expect(compareVerifiedOffers(['fonte A'], [query], [{ ...attempt, status: 'error', offers: [] }], 'pix').complete).toBe(false)
    expect(compareVerifiedOffers(['fonte A'], [query], [{ ...attempt, coverage: 'partial' }], 'pix').complete).toBe(false)
    expect(compareVerifiedOffers(['fonte A'], [query], [attempt, attempt], 'pix').complete).toBe(false)
    expect(compareVerifiedOffers(['fonte A'], [query], [{ ...attempt, offers: [{ ...quote, purchaseSummaryVerified: false }] }], 'pix').complete).toBe(false)
    expect(compareVerifiedOffers(['fonte A'], [query], [{ ...attempt, offers: [{ ...quote, bookingUrl: 'javascript:alert(1)' }] }], 'pix').complete).toBe(false)
    expect(compareVerifiedOffers(['fonte A'], [query], [{ ...attempt, offers: [{ ...quote, inbound: '2027-02-24' }] }], 'pix').complete).toBe(false)
    expect(compareVerifiedOffers(['fonte A'], [query], [attempt], 'card').complete).toBe(false)
  })
})
