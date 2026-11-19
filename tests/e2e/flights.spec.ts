import { expect, test } from '@playwright/test'

test('pesquisa passagens e mostra ofertas com estado das fontes', async ({ page }) => {
  test.setTimeout(60_000)
  await page.route('**/api/flights', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      request: { origin: 'GRU', destination: 'REC', departure: '2027-02-17', inbound: '2027-02-23', flexibilityDays: 1 },
      startedAt: '2026-11-19T12:00:00.000Z', finishedAt: '2026-11-19T12:00:02.000Z', coverage: 'partial',
      note: 'Resultados observados nas páginas consultadas. A cobertura é parcial.',
      sources: [
        { id: 'ourtrip', name: 'OurTrip', status: 'success', checkedDates: 2, requestedDates: 9, message: 'Inventário parcial.' },
        { id: 'decolar', name: 'Decolar', status: 'blocked', checkedDates: 0, requestedDates: 9, message: 'Acesso bloqueado.' },
      ],
      offers: [{ id: 'ourtrip:1', source: 'ourtrip', sourceName: 'OurTrip', seller: 'OurTrip', origin: 'GRU', destination: 'REC',
        departure: '2027-02-17', inbound: '2027-02-23', airline: 'Azul', priceCents: 127990, currency: 'BRL', paymentMethod: 'Pix',
        taxesIncluded: true, bookingUrl: 'https://ourtrip.com.br/busca?type=flights', purchaseSummaryVerified: true,
        observedAt: '2026-11-19T12:00:01.000Z', coverage: 'partial' }],
    }),
  }))
  await page.goto('/')
  await page.getByLabel('Origem · IATA').fill('GRU')
  await page.getByLabel('Destino · IATA').fill('REC')
  await page.getByLabel('Ida', { exact: true }).fill('2027-02-17')
  await page.getByLabel('Volta', { exact: true }).fill('2027-02-23')
  await page.getByLabel('Flexibilidade').selectOption('1')
  await page.getByRole('button', { name: 'Buscar passagens' }).click()

  await expect(page.getByText('RESULTADOS OBSERVADOS', { exact: true })).toBeVisible()
  await expect(page.locator('.flight-offer')).toContainText('R$')
  await expect(page.locator('.flight-sources li').filter({ hasText: 'Decolar' })).toContainText('acesso bloqueado')
  await expect(page.getByRole('link', { name: 'Ver oferta no site' })).toHaveAttribute('href', /ourtrip\.com\.br/)
})
