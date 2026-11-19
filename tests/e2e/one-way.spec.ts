import { expect, test } from '@playwright/test'

test('compara cada dia do intervalo de ida e mostra a fonte de cada oferta', async ({ page }) => {
  test.setTimeout(60000)
  const requested: string[] = []
  await page.route('**/api/flights-one-way', async route => {
    const body = route.request().postDataJSON() as { date: string; origin: string; destination: string }
    requested.push(body.date)
    const price = body.date.endsWith('04') ? 90000 : body.date.endsWith('05') ? 110000 : 120000
    await route.fulfill({ json: { date: body.date, status: 'success', message: 'Cobertura parcial',
      sources: [{ name: 'MaxMilhas', status: 'success' }, { name: '123milhas', status: 'error' }],
      offers: [{ ...body, source: 'MaxMilhas', airline: 'Gol', priceCents: price,
        bookingUrl: `https://www.maxmilhas.com.br/busca-passagens-aereas/OW/POA/MAB/${body.date}/1/0/0/EC` }] } })
  })
  await page.goto('/')
  await expect(page.getByLabel('Volta')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Encontre a melhor data para viajar.' })).toBeVisible()
  await page.getByLabel('Origem · IATA').first().fill('POA')
  await page.getByLabel('Destino · IATA').first().fill('MAB')
  await page.getByLabel('Embarque a partir de').fill('2026-12-03')
  await page.getByLabel('Até', { exact: true }).fill('2026-12-05')
  await page.getByLabel('Preço mínimo (R$)').fill('900')
  await page.getByLabel('Preço máximo (R$)').fill('1100')
  await page.getByRole('button', { name: 'Buscar passagens de ida' }).click()
  await expect(page.getByText(/3 de 3 dias processados/)).toBeVisible()
  expect(requested.sort()).toEqual(['2026-12-03', '2026-12-04', '2026-12-05'])
  const cards = page.locator('.flight-search-section').filter({ hasText: 'SOMENTE IDA' }).locator('.flight-offer')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText('900,00')
  await expect(cards.first().getByRole('link')).toHaveAttribute('href', /2026-12-04/)
  await expect(cards.nth(1)).toContainText('1.100,00')
  await expect(page.getByText(/2 de 3 ofertas dentro da faixa de preço/)).toBeVisible()
  await page.getByText('Estado de cada data').click()
  await expect(page.getByText('123milhas: falha na consulta').first()).toBeVisible()
})
