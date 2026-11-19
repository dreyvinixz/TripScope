import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

const sellers = [
  { domain: 'trip.com', name: 'Trip.com' },
  { domain: 'kiwi.com', name: 'Kiwi.com' },
  { domain: 'wowtickets.com', name: 'Wowtickets' },
  { domain: 'enuygun.com', name: 'Enuygun' },
  { domain: 'gotogate.com', name: 'Gotogate' },
  { domain: 'flightnetwork.com', name: 'FlightNetwork' },
  { domain: 'esky.com', name: 'eSky' },
  { domain: 'turna.com', name: 'Turna' },
  { domain: 'kupibilet.ru', name: 'Kupibilet' },
  { domain: 'city.travel', name: 'City.Travel' },
  { domain: 'tickets.com', name: 'Tickets' },
] as const

function formattedDay(date: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`)).toLowerCase()
}

function sellerForUrl(value: string): { url: URL; seller: string } | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const match = sellers.find(({ domain }) => url.hostname === domain || url.hostname.endsWith(`.${domain}`))
    return match ? { url, seller: match.name } : null
  } catch { return null }
}

function bookingUrlMatchesQuery(url: URL, query: OneWayQuery): boolean {
  const [year, month, day] = query.date.split('-')
  const dates = [query.date, `${day}.${month}.${year}`, `${day}-${month}-${year}`, `${year}${month}${day}`]
  const values = [...url.searchParams.values()]
  const hasExplicitRoute = url.searchParams.has('dcity') || url.searchParams.has('acity')
  const routeMatches = hasExplicitRoute
    ? url.searchParams.get('dcity') === query.origin && url.searchParams.get('acity') === query.destination
    : values.includes(query.origin) && values.includes(query.destination)
  const queryMatch = routeMatches && (url.searchParams.get('ddate') === query.date || dates.some(date => values.includes(date))) &&
    (!url.searchParams.has('flighttype') || url.searchParams.get('flighttype') === 'S')
  const parts = decodeURIComponent(url.pathname).split('/').filter(Boolean)
  const routeIndex = parts.findIndex((part, index) => part === query.origin && parts[index + 1] === query.destination)
  const pathMatch = routeIndex >= 0 && parts[routeIndex + 2] === 'E' && dates.includes(parts[routeIndex + 3] ?? '')
  return queryMatch || pathMatch
}

export function oneWayVolarUrl(query: OneWayQuery): string {
  if (!/^[A-Z]{3}$/.test(query.origin) || !/^[A-Z]{3}$/.test(query.destination) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(query.date) || query.origin === query.destination) throw new Error('Busca inválida')
  const url = new URL('https://volar.com/pt/search')
  for (const [key, value] of Object.entries({ from: query.origin, to: query.destination,
    depart: query.date, adults: '1', cabin: 'Y' })) url.searchParams.set(key, value)
  return url.href
}

export function parseOneWayVolarCard(text: string, query: OneWayQuery, bookingUrl: string) {
  const target = sellerForUrl(bookingUrl)
  if (!target || !bookingUrlMatchesQuery(target.url, query)) return null

  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const departureIndex = lines.indexOf('IDA')
  const priceIndex = lines.indexOf('PREÇO')
  const day = formattedDay(query.date)
  const dateIndex = lines.findIndex(line => line.toLowerCase().includes(day))
  if (departureIndex < 0 || priceIndex <= departureIndex || dateIndex <= departureIndex || dateIndex >= priceIndex ||
    lines.indexOf('VOLTA') >= 0 || !lines.slice(departureIndex, priceIndex).includes(query.origin) ||
    !lines.slice(departureIndex, priceIndex).includes(query.destination)) return null
  const route = lines.slice(departureIndex, priceIndex)
  if (route.indexOf(query.destination) <= route.indexOf(query.origin)) return null

  const amount = /^(\d[\d.]*(?:,\d{2})?)\s+BRL$/i.exec(lines[priceIndex + 1] ?? '')
  if (!amount) return null
  const [whole, fraction = '00'] = amount[1].split(',')
  const priceCents = Number(whole.replaceAll('.', '')) * 100 + Number(fraction)
  const airline = lines[dateIndex + 1]
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0 || !airline) return null
  return { ...query, airline, seller: target.seller, priceCents, bookingUrl: target.url.href, source: 'Volar' as const }
}

export async function collectOneWayVolar(page: Page, query: OneWayQuery) {
  const searchUrl = oneWayVolarUrl(query)
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 25000 })
  await page.getByRole('button', { name: 'Buscar voos', exact: true }).click({ timeout: 10000 })
  await page.getByRole('button', { name: 'Ver oferta', exact: true }).first().waitFor({ timeout: 30000 })
  const body = await page.locator('body').innerText()
  const search = new URL(page.url())
  if (search.searchParams.get('from') !== query.origin || search.searchParams.get('to') !== query.destination ||
    search.searchParams.get('depart') !== query.date || !body.includes(formattedDay(query.date)) ||
    !body.includes(query.date.slice(0, 4)) || !body.includes(`${query.origin} → ${query.destination}`)) throw new Error('Volar não confirmou a rota e a data exatas.')

  // Volar may include nearby departure airports in the same search.
  const exactOrigin = page.getByRole('button', { name: new RegExp(`^${query.origin}\\s+\\d+$`) }).locator('visible=true').first()
  if (await exactOrigin.count()) await exactOrigin.click({ force: true })

  const cheapest = page.getByRole('button', { name: /^Mais barato/ }).locator('visible=true').first()
  if (await cheapest.count()) {
    await cheapest.click({ force: true })
    await page.waitForTimeout(500)
  }
  const buttons = page.getByRole('button', { name: 'Ver oferta', exact: true })
  let selectedOffer: ReturnType<typeof buttons.nth> | undefined
  let cardText = ''
  for (let index = 0; index < await buttons.count(); index++) {
    const button = buttons.nth(index)
    const text = await button.evaluate((element, expected) => {
      let current: HTMLElement | null = element as HTMLElement
      while (current) {
        const text = current.innerText
        if (text.includes('IDA') && text.includes('PREÇO') && !text.includes('VOLTA') &&
          text.includes(expected.origin) && text.includes(expected.destination) && (text.match(/Ver detalhes/g) ?? []).length === 1) return text
        current = current.parentElement
      }
      return ''
    }, query)
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    const departure = lines.indexOf('IDA')
    const price = lines.indexOf('PREÇO')
    const route = lines.slice(departure + 1, price)
    if (departure >= 0 && price > departure && route.includes(query.origin) &&
      route.indexOf(query.destination) > route.indexOf(query.origin) &&
      route.some(line => line.toLowerCase().includes(formattedDay(query.date)))) {
      selectedOffer = button
      cardText = text
      break
    }
  }
  if (!selectedOffer || !cardText) throw new Error('Volar não exibiu uma oferta para os aeroportos e a data solicitados.')

  const popupPromise = page.waitForEvent('popup', { timeout: 15000 }).catch(() => null)
  await selectedOffer.click({ force: true })
  const popup = await popupPromise
  if (!popup) throw new Error('Volar não abriu o link direto do vendedor.')
  await popup.waitForURL(url => url.hostname !== 'about:blank' && !url.hostname.endsWith('volar.com'), { timeout: 15000 }).catch(() => undefined)
  const bookingUrl = popup.url()
  await popup.close().catch(() => undefined)
  return parseOneWayVolarCard(cardText, query, bookingUrl)
}
