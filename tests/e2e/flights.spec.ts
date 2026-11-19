import { expect, test } from '@playwright/test'

test('busca somente ida em cada data informada e mostra fonte e link da oferta', async ({ page }) => {
  const requested: string[] = []
  await page.route('**/api/flights-one-way', async route => {
    const input = route.request().postDataJSON() as { origin: string; destination: string; date: string }
    requested.push(input.date)
    await route.fulfill({ json: {
      date: input.date,
      status: 'success',
      message: 'Cobertura parcial das fontes consultadas.',
      sources: [{ name: 'Decolar', status: 'success' }, { name: 'GOL', status: 'empty' }],
      offers: [{ ...input, source: 'Decolar', seller: 'Decolar', airline: 'LATAM', priceCents: 127990,
        bookingUrl: `https://www.decolar.com/shop/flights/results/oneway/${input.origin}/${input.destination}/${input.date}/1/0/0` }],
    } })
  })

  await page.goto('/')
  const search = page.locator('.flight-search-section').filter({ hasText: 'PASSAGENS / SOMENTE IDA' })
  await expect(search.getByLabel('Volta')).toHaveCount(0)
  await search.getByLabel('Origem · IATA').fill('GRU')
  await search.getByLabel('Destino · IATA').fill('REC')
  await search.getByLabel('Embarque a partir de').fill('2027-02-17')
  await search.getByLabel('Até', { exact: true }).fill('2027-02-18')
  await search.getByRole('button', { name: 'Buscar passagens de ida' }).click()

  await expect(search.getByText(/2 de 2 dias processados/)).toBeVisible()
  expect(requested.sort()).toEqual(['2027-02-17', '2027-02-18'])
  const offer = search.locator('.flight-offer').first()
  await expect(offer).toContainText('Decolar')
  await expect(offer).toContainText('LATAM')
  await expect(offer.getByRole('link')).toHaveAttribute('href', /decolar\.com/)
  await search.getByText('Estado de cada data').click()
  await expect(search.getByText('GOL: sem oferta validada').first()).toBeVisible()
})
