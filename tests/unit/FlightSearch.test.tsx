import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FlightSearch } from '../../src/components/FlightSearch/FlightSearch'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('FlightSearch', () => {
  it('envia aeroportos, datas e flexibilidade e mostra ofertas e estado de fontes', async () => {
    const requests: RequestInit[] = []
    const payload = {
      request: { origin: 'GRU', destination: 'REC', departure: '2027-02-17', inbound: '2027-02-23', flexibilityDays: 1 },
      startedAt: '2026-11-19T12:00:00.000Z', finishedAt: '2026-11-19T12:00:02.000Z', coverage: 'partial',
      note: 'Cobertura parcial das fontes consultadas.',
      sources: [
        { id: 'ourtrip', name: 'OurTrip', status: 'success', checkedDates: 2, requestedDates: 9, message: 'Inventário parcial.' },
        { id: 'decolar', name: 'Decolar', status: 'blocked', checkedDates: 0, requestedDates: 9, message: 'Acesso bloqueado.' },
      ],
      offers: [{ id: 'ourtrip:1', source: 'ourtrip', sourceName: 'OurTrip', seller: 'OurTrip', origin: 'GRU', destination: 'REC',
        departure: '2027-02-17', inbound: '2027-02-23', airline: 'Azul', priceCents: 127990, currency: 'BRL',
        paymentMethod: 'Não informado', taxesIncluded: true, bookingUrl: 'https://ourtrip.com.br/busca?type=flights',
        purchaseSummaryVerified: true, observedAt: '2026-11-19T12:00:01.000Z', coverage: 'partial' }],
    }
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(init ?? {})
      return Promise.resolve({ ok: true, json: () => Promise.resolve(payload) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<FlightSearch />)
    fireEvent.change(screen.getByLabelText('Origem · IATA'), { target: { value: 'gru' } })
    fireEvent.change(screen.getByLabelText('Destino · IATA'), { target: { value: 'rec' } })
    fireEvent.change(screen.getByLabelText('Ida'), { target: { value: '2027-02-17' } })
    fireEvent.change(screen.getByLabelText('Volta'), { target: { value: '2027-02-23' } })
    fireEvent.change(screen.getByLabelText('Flexibilidade'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar passagens' }))

    expect(await screen.findByText('RESULTADOS OBSERVADOS')).toBeTruthy()
    expect(screen.getByText(/1\.279,90/)).toBeTruthy()
    expect(screen.getByText(/acesso bloqueado/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ver oferta no site/ }).getAttribute('href')).toContain('ourtrip.com.br')
    expect(requests[0]?.body).toBe(JSON.stringify({ origin: 'GRU', destination: 'REC', departure: '2027-02-17', inbound: '2027-02-23', flexibilityDays: 1 }))
  })
})
