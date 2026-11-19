import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

const cityLabel = (month: number, year: number) => {
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month, 1)))
  return `${monthName[0].toLocaleUpperCase('pt-BR')}${monthName.slice(1)}\n${year}`
}

function parseBrazilianPrice(text: string): number | null {
  const match = /R\$\s*([\d.]+)\s*,\s*(\d{2})/.exec(text.replace(/\s+/g, ' '))
  if (!match) return null
  const cents = Number(match[1].replaceAll('.', '')) * 100 + Number(match[2])
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null
}

function sellerName(text: string): string | null {
  const match = /VER NO SITE\s+(.+)/i.exec(text.replace(/\s+/g, ' '))
  return match?.[1]?.trim() || null
}

function airlineFromItinerary(text: string): string {
  const code = /Voo\s+n[ºo.]?\s*([A-Z0-9]{2})\d{3,4}/i.exec(text)?.[1]?.toUpperCase()
  return ({ LA: 'LATAM', JJ: 'LATAM', G3: 'GOL', AD: 'Azul' } as Record<string, string>)[code ?? ''] ?? 'Companhia não identificada'
}

async function clickWithContext(action: () => Promise<void>, label: string) {
  try { await action() }
  catch { throw new Error(`Voopter: clique expirou em ${label}.`) }
}

export function parseOneWayVoopterSeller(cardText: string, sellerText: string, query: OneWayQuery, bookingUrl: string) {
  let url: URL
  try { url = new URL(bookingUrl) } catch { return null }
  if (url.protocol !== 'https:' || url.hostname !== 'www.voopter.com.br' ||
    url.searchParams.get('origin-airport') !== query.origin ||
    url.searchParams.get('destination-airport') !== query.destination ||
    url.searchParams.get('departure-date') !== query.date ||
    !url.searchParams.has('total-expected-requests')) return null

  const itinerary = cardText.replace(/\s+/g, ' ')
  const sellerDetails = sellerText.replace(/\s+/g, ' ')
  const [, month, day] = query.date.split('-')
  const dateLabel = `${Number(day)}/${Number(month)}`
  if (!itinerary.includes(query.origin) || !itinerary.includes(query.destination) || !itinerary.includes(dateLabel)) return null
  const seller = sellerName(sellerDetails)
  const priceCents = parseBrazilianPrice(sellerDetails)
  if (!seller || priceCents === null) return null
  return { ...query, airline: airlineFromItinerary(itinerary), seller, priceCents, bookingUrl: url.href, source: 'Voopter' as const }
}

export async function collectOneWayVoopter(page: Page, query: OneWayQuery) {
  await page.goto('https://www.voopter.com.br/', { waitUntil: 'domcontentloaded', timeout: 25000 })
  await page.locator('input[type="radio"][value="oneWay"]').check({ force: true })

  const selectAirport = async (placeholder: string, code: string) => {
    const input = page.getByPlaceholder(placeholder)
    await input.fill(code)
    const suggestion = page.getByText(new RegExp(`\\(${code}\\)$`)).first()
    await suggestion.waitFor({ timeout: 8000 })
    await clickWithContext(() => suggestion.click({ force: true }), `aeroporto ${code}`)
  }
  await selectAirport('Partindo de onde?', query.origin)
  await selectAirport('Indo para onde?', query.destination)

  const [year, month, day] = query.date.split('-').map(Number)
  const targetLabel = cityLabel(month - 1, year)
  await clickWithContext(() => page.getByText('Ida', { exact: true }).click({ force: true }), 'seletor de ida')
  for (let attempt = 0; attempt < 36; attempt++) {
    const body = await page.locator('body').innerText()
    if (body.includes(targetLabel)) break
    const nextMonth = page.getByRole('button', { name: 'Next month' }).last()
    if (!await nextMonth.count()) throw new Error('Calendário do Voopter sem navegação mensal.')
    await clickWithContext(() => nextMonth.click({ force: true }), 'próximo mês do calendário')
    if (attempt === 35) throw new Error('Data fora do calendário disponível no Voopter.')
  }

  const matchingDay = page.getByText(String(day), { exact: true })
  let selected = false
  for (let index = 0; index < await matchingDay.count(); index++) {
    const monthText = await matchingDay.nth(index).evaluate(element => {
      let parent: HTMLElement | null = element as HTMLElement
      for (let level = 0; level < 4 && parent; level++) parent = parent.parentElement
      return parent?.innerText ?? ''
    })
    if (monthText.includes(targetLabel)) {
      await clickWithContext(() => matchingDay.nth(index).click({ force: true }), 'dia do calendário')
      selected = true
      break
    }
  }
  if (!selected) throw new Error('Data de ida não encontrada no calendário do Voopter.')
  await page.keyboard.press('Escape')
  await clickWithContext(() => page.getByRole('button', { name: 'BUSCAR PASSAGENS' }).click({ force: true }), 'buscar passagens')
  await page.waitForFunction(({ origin, destination, date }) => {
    const url = new URL(location.href)
    return url.searchParams.get('origin-airport') === origin &&
      url.searchParams.get('destination-airport') === destination &&
      url.searchParams.get('departure-date') === date
  }, { origin: query.origin, destination: query.destination, date: query.date }, { timeout: 10000 })
  await page.locator('div[class*="sc-GJnUB"]').first().waitFor({ timeout: 25000 })
  // Providers arrive asynchronously; give the comparison time to include later sellers.
  await page.getByText('Buscando os melhores preços', { exact: true }).waitFor({ state: 'hidden', timeout: 12000 }).catch(() => undefined)

  const results = page.locator('div[class*="sc-GJnUB"]')
  const card = results.first()
  const cardText = await card.innerText()
  const expandSellers = card.getByText(/VER OUTROS.*VENDEDORES/i).first()
  if (await expandSellers.count()) await clickWithContext(() => expandSellers.click({ force: true }), 'expandir vendedores')
  else await clickWithContext(() => card.getByText('VEJA MAIS', { exact: true }).click({ force: true }), 'ver mais')

  const pageUrl = page.url()
  const sellerButtons = await card.getByRole('button', { name: /Ver no site/i }).all()
  const offers = []
  for (const button of sellerButtons) {
    const sellerText = await button.evaluate(element => element.parentElement instanceof HTMLElement
      ? element.parentElement.innerText
      : element.textContent ?? '')
    const candidate = parseOneWayVoopterSeller(await card.innerText() || cardText, sellerText, query, pageUrl)
    if (candidate) offers.push(candidate)
  }
  return offers.sort((a, b) => a.priceCents - b.priceCents)
}
