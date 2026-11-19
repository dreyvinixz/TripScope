import { expect, test } from '@playwright/test'

test('controla o monitor local usando a rota e o intervalo informados', async ({ page }) => {
  const actions: Array<{ action: string; config?: { origin: string; destination: string; startDate: string; endDate: string } }> = []
  await page.route('**/api/flight-monitor', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true, running: false, lastRun: { completedAt: '2026-11-19T15:00:00Z', status: 'success' } } })
    actions.push(route.request().postDataJSON() as typeof actions[number])
    await route.fulfill({ json: { ok: true } })
  })
  await page.goto('/')
  await page.getByLabel('Origem · IATA').first().fill('POA')
  await page.getByLabel('Destino · IATA').first().fill('MAB')
  await page.getByLabel('Embarque a partir de').fill('2026-12-03')
  await page.getByLabel('Até', { exact: true }).fill('2026-12-05')
  await page.getByRole('button', { name: 'Ativar monitoramento' }).click()
  await expect(page.getByText('Monitoramento ativado.')).toBeVisible()
  await page.getByRole('button', { name: 'Executar agora' }).click()
  await expect(page.getByText('Execução solicitada.')).toBeVisible()
  await page.getByRole('button', { name: 'Parar monitoramento' }).click()
  await expect(page.getByText('Monitoramento parado.')).toBeVisible()
  expect(actions.map(action => action.action)).toEqual(['activate', 'run', 'stop'])
  expect(actions[0].config).toEqual({ origin: 'POA', destination: 'MAB', startDate: '2026-12-03', endDate: '2026-12-05' })
  await expect(page.getByText(/Agendamento ativo/)).toBeVisible()
})

test('exibe a oferta da Decolar e o link da pesquisa exata', async ({ page }) => {
  await page.route('**/api/flights-one-way', async route => {
    const query = route.request().postDataJSON() as { date: string; origin: string; destination: string }
    await route.fulfill({ json: { date: query.date, status: 'success', message: 'Cobertura parcial',
      sources: [{ name: 'Decolar', status: 'success' }], offers: [{ ...query, source: 'Decolar', seller: 'Decolar', airline: 'LATAM', priceCents: 131700,
        bookingUrl: `https://www.decolar.com/shop/flights/results/oneway/${query.origin}/${query.destination}/${query.date}/1/0/0` }] } })
  })
  await page.goto('/')
  await page.getByLabel('Origem · IATA').first().fill('POA')
  await page.getByLabel('Destino · IATA').first().fill('MAB')
  await page.getByLabel('Embarque a partir de').fill('2026-12-03')
  await page.getByLabel('Até', { exact: true }).fill('2026-12-03')
  await page.getByRole('button', { name: 'Buscar passagens de ida' }).click()
  const offer = page.locator('.flight-offer').filter({ hasText: 'Decolar' })
  await expect(offer).toContainText('1.317,00')
  await expect(offer.getByRole('link')).toHaveAttribute('href', 'https://www.decolar.com/shop/flights/results/oneway/POA/MAB/2026-12-03/1/0/0')
  await expect(page.getByText(/preço da Decolar pode incluir cupom/i)).toBeVisible()
})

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
        bookingUrl: `https://www.maxmilhas.com.br/busca-passagens-aereas/OW/POA/MAB/${body.date}/1/0/0/EC` },
      ...(body.date.endsWith('03') ? [
        { ...body, source: 'Volar', airline: 'LATAM Chile', seller: 'City.Travel', priceCents: 92500,
          bookingUrl: 'https://city.travel/avia/partner2/POA/MAB/E/03.12.2026/0/1-0-0/opaque-token?rt=RTAMAB&cur=BRL' },
        { ...body, source: 'Voopter', airline: 'LATAM', seller: 'CVC VIAGENS', priceCents: 95000,
          bookingUrl: `https://www.voopter.com.br/passagens-aereas/POA/MAB?origin-airport=POA&destination-airport=MAB&departure-date=${body.date}&total-expected-requests=1` },
        { ...body, source: 'Voopter', airline: 'LATAM', seller: 'ZUPPER', priceCents: 100000,
          bookingUrl: `https://www.voopter.com.br/passagens-aereas/POA/MAB?origin-airport=POA&destination-airport=MAB&departure-date=${body.date}&total-expected-requests=1` },
      ] : [])] } })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Encontre a melhor data para viajar.' })).toBeVisible()
  const oneWaySearch = page.locator('.flight-search-section').filter({ hasText: 'SOMENTE IDA' })
  await expect(oneWaySearch.getByLabel('Volta')).toHaveCount(0)
  await page.getByLabel('Origem · IATA').first().fill('POA')
  await page.getByLabel('Destino · IATA').first().fill('MAB')
  await page.getByLabel('Embarque a partir de').fill('2026-12-03')
  await page.getByLabel('Até', { exact: true }).fill('2026-12-05')
  await page.getByRole('button', { name: 'Buscar passagens de ida' }).click()
  await expect(page.getByText(/3 de 3 dias processados/)).toBeVisible()
  await page.getByLabel('Preço mínimo (R$)').fill('900')
  await page.getByLabel('Preço máximo (R$)').fill('1100')
  await page.getByRole('button', { name: 'Filtrar preços' }).click()
  expect(requested.sort()).toEqual(['2026-12-03', '2026-12-04', '2026-12-05'])
  const cards = page.locator('.flight-search-section').filter({ hasText: 'SOMENTE IDA' }).locator('.flight-offer')
  await expect(cards).toHaveCount(5)
  await expect(cards.first()).toContainText('900,00')
  await expect(cards.first().getByRole('link')).toHaveAttribute('href', /2026-12-04/)
  await expect(cards.nth(1)).toContainText('vendedor: City.Travel')
  await expect(cards.nth(1).getByRole('link')).toHaveText('Comprar em City.Travel ↗')
  await expect(cards.nth(2)).toContainText('vendedor: CVC VIAGENS')
  await expect(cards.nth(3)).toContainText('vendedor: ZUPPER')
  await expect(cards.nth(4)).toContainText('1.100,00')
  await expect(page.getByText(/5 de 6 ofertas dentro da faixa de preço/)).toBeVisible()
  await page.getByText('Estado de cada data').click()
  await expect(page.getByText('123milhas: falha na consulta').first()).toBeVisible()
})

test('valida a faixa de preço sem iniciar uma nova busca', async ({ page }) => {
  let requests = 0
  await page.route('**/api/flights-one-way', async route => {
    requests++
    const body = route.request().postDataJSON() as { date: string; origin: string; destination: string }
    await route.fulfill({ json: { date: body.date, status: 'empty', message: 'Busca simulada', offers: [], sources: [] } })
  })
  await page.goto('/')
  await page.getByLabel('Origem · IATA').first().fill('POA')
  await page.getByLabel('Destino · IATA').first().fill('MAB')
  await page.getByLabel('Embarque a partir de').fill('2026-12-03')
  await page.getByLabel('Até', { exact: true }).fill('2026-12-03')
  await page.getByRole('button', { name: 'Buscar passagens de ida' }).click()
  await expect(page.getByText(/1 de 1 dias processados/)).toBeVisible()
  await page.getByLabel('Preço mínimo (R$)').fill('1100')
  await page.getByLabel('Preço máximo (R$)').fill('900')
  await page.getByRole('button', { name: 'Filtrar preços' }).click()
  await expect(page.getByRole('alert')).toContainText('O preço mínimo não pode ser maior que o preço máximo.')
  expect(requests).toBe(1)
})
