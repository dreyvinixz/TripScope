import type { Page } from '@playwright/test'

export interface FlightQuery {
  origin: string
  destination: string
  departure: string
  inbound: string
}

export interface ObservedFlight {
  source: 'OurTrip'
  airline: string
  priceCents: number
  currency: 'BRL'
  departure: string
  inbound: string
  origin: string
  destination: string
  details: string
  searchUrl: string
}

export interface CheckedOurTripFlight extends ObservedFlight {
  purchaseSummaryVerified: true
  linkScope: 'search'
}

const monthNames = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** The link opens the seller's search; it is not a reservation or a locked fare. */
export function ourTripSearchUrl(query: FlightQuery): string {
  const url = new URL('https://ourtrip.com.br/busca')
  const params: Record<string, string> = {
    type: 'flights', tripType: 'roundtrip', cabinClass: 'economy', passengers: '1-0-0',
    origin: query.origin, destination: query.destination,
    departureDate: query.departure, returnDate: query.inbound,
  }
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url.href
}

function dateInText(date: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null
  const month = monthNames[Number(match[2]) - 1]
  return month ? `${Number(match[3])} de ${month} de ${match[1]}` : null
}

export function validFlightQuery(query: FlightQuery): boolean {
  return /^[A-Z]{3}$/.test(query.origin) && /^[A-Z]{3}$/.test(query.destination) &&
    query.origin !== query.destination && !!dateInText(query.departure) && !!dateInText(query.inbound) &&
    query.departure <= query.inbound
}

/** Reject incomplete cards, unrelated routes/dates and prices without taxes. */
export function parseOurTripCard(text: string, query: FlightQuery): ObservedFlight | null {
  if (!validFlightQuery(query)) return null
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const departure = dateInText(query.departure)
  const inbound = dateInText(query.inbound)
  const ida = lines.indexOf('Ida')
  const volta = lines.indexOf('Volta')
  const total = lines.indexOf('Total')
  if (!departure || !inbound || !lines[0] || ida < 0 || volta <= ida || total <= volta ||
      !lines.some(line => line === 'Ida e volta · 1') ||
      !lines.slice(ida, volta).some(line => line.toLowerCase().includes(departure)) ||
      !lines.slice(volta, total).some(line => line.toLowerCase().includes(inbound)) ||
      lines.indexOf(query.origin, ida) < ida || lines.indexOf(query.destination, ida) < 0 ||
      lines.indexOf(query.destination, ida) >= volta || lines.indexOf(query.origin, ida) >= lines.indexOf(query.destination, ida) ||
      lines.indexOf(query.destination, volta) < volta || lines.indexOf(query.origin, volta) < 0 ||
      lines.indexOf(query.origin, volta) >= total || lines.indexOf(query.destination, volta) >= lines.indexOf(query.origin, volta) ||
      lines[total + 2] !== 'Taxas incluídas') return null
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 1] ?? '')
  if (!amount) return null
  const priceCents = Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { source: 'OurTrip', airline: lines[0], priceCents, currency: 'BRL', ...query,
    details: lines.slice(ida, total).join('\n'), searchUrl: ourTripSearchUrl(query) }
}

/** Verify the seller's purchase summary without initiating checkout or payment. */
export function diagnoseOurTripSummary(text: string, offer: ObservedFlight, airlineLabels: string[] = []): string | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.indexOf('Ida')
  const volta = lines.indexOf('Volta')
  const total = lines.lastIndexOf('Total')
  const dateSummary = (date: string): string => {
    const parsed = new Date(`${date}T12:00:00Z`)
    const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(parsed).replace('.', '')
    return `${dayMonth}, ${date.slice(0, 4)}`
  }
  if (ida < 0 || volta <= ida || total <= volta || !lines.includes('Finalizar compra') || !lines.includes('Taxas incluídas') ||
      !lines.includes('1 passageiro') || !lines.includes('Econômica') ||
      !lines.slice(ida, volta).includes(dateSummary(offer.departure)) || !lines.slice(volta, total).includes(dateSummary(offer.inbound))) return 'dados ou datas ausentes'
  const out = lines.slice(ida, volta)
  const back = lines.slice(volta, total)
  if (out.indexOf(offer.origin) < 0 || out.indexOf(offer.destination) <= out.indexOf(offer.origin) ||
      back.indexOf(offer.destination) < 0 || back.indexOf(offer.origin) <= back.indexOf(offer.destination)) return 'aeroportos divergentes'
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 1] ?? '')
  if (!amount || Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2]) !== offer.priceCents) return 'preço divergente'
  const [outDetails, backDetails] = offer.details.split('\nVolta\n')
  const outTimes = outDetails?.match(/\b\d{2}:\d{2}\b/g) ?? []
  const backTimes = backDetails?.match(/\b\d{2}:\d{2}\b/g) ?? []
  const carrier = offer.airline.split(/\s+/)[0].toLocaleLowerCase('pt-BR')
  const labels = airlineLabels.map(label => label.toLocaleLowerCase('pt-BR'))
  const outCarrier = out.join(' ').toLocaleLowerCase('pt-BR').includes(carrier) || !!labels[0]?.includes(carrier)
  const backCarrier = back.join(' ').toLocaleLowerCase('pt-BR').includes(carrier) || !!labels[1]?.includes(carrier)
  if (carrier.length <= 1 || !outCarrier || !backCarrier) return 'companhia divergente'
  if (outTimes.length < 2 || backTimes.length < 2 || !outTimes.every(time => out.join(' ').includes(time)) ||
      !backTimes.every(time => back.join(' ').includes(time))) return 'horários divergentes'
  return null
}

export function matchesOurTripSummary(text: string, offer: ObservedFlight, airlineLabels: string[] = []): boolean {
  return diagnoseOurTripSummary(text, offer, airlineLabels) === null
}

export async function verifyOurTripSelection(page: Page, offer: ObservedFlight, onMismatch?: (reason: string) => void): Promise<CheckedOurTripFlight | null> {
  const markers = page.getByText('Taxas incluídas', { exact: true }).locator('visible=true')
  const cards = await markers.evaluateAll(elements => elements.map(element => {
    let current: HTMLElement | null = element as HTMLElement
    while (current) {
      const text = current.innerText
      if (text.includes('Ida e volta') && text.includes('Selecionar') &&
          (text.match(/Taxas incluídas/g) ?? []).length === 1) return text
      current = current.parentElement
    }
    return ''
  }))
  const index = cards.findIndex(card => {
    const parsed = parseOurTripCard(card, offer)
    return parsed?.priceCents === offer.priceCents && parsed.details === offer.details && parsed.airline === offer.airline
  })
  if (index < 0) { onMismatch?.('cartão não encontrado'); return null }
  await page.getByText('Selecionar', { exact: true }).locator('visible=true').nth(index).click()
  const dialog = page.getByRole('dialog').locator('visible=true')
  await dialog.waitFor({ timeout: 10000 })
  const labels = await dialog.locator('img').evaluateAll(images => images.map(image => image.getAttribute('alt') ?? ''))
  const reason = diagnoseOurTripSummary(await dialog.innerText(), offer, labels)
  await dialog.getByRole('button', { name: 'Close' }).click()
  if (reason) { onMismatch?.(reason); return null }
  return { ...offer, purchaseSummaryVerified: true, linkScope: 'search' }
}

/** Collects the cards rendered by the site, not an exhaustive inventory. */
export async function collectOurTrip(page: Page, query: FlightQuery): Promise<ObservedFlight[]> {
  if (!validFlightQuery(query)) throw new Error('Rota ou datas inválidas')
  await page.goto(ourTripSearchUrl(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  const markers = page.getByText('Taxas incluídas', { exact: true }).locator('visible=true')
  await markers.first().waitFor({ timeout: 60000 })
  const cheapest = page.getByText('Mais barato', { exact: true }).locator('visible=true').first()
  if (await cheapest.count()) {
    const label = await cheapest.locator('..').innerText()
    const expected = /R\$\s*[\d.]+,\d{2}/.exec(label)?.[0]
    await cheapest.click()
    // The page updates asynchronously; do not assume the click sorted immediately.
    if (expected) {
      for (let i = 0; i < 20; i++) {
        const first = await markers.first().locator('..').innerText()
        if (first.includes(expected)) break
        await page.waitForTimeout(250)
      }
    }
  }
  // Cards are nested under the tax label; locate the nearest ancestor containing one
  // return-trip card instead of depending on generated CSS class names.
  const cards = await markers.evaluateAll(elements => elements.map(element => {
    let current: HTMLElement | null = element as HTMLElement
    while (current) {
      const text = current.innerText
      if (text.includes('Ida e volta') && text.includes('Selecionar') &&
          (text.match(/Taxas incluídas/g) ?? []).length === 1) return text
      current = current.parentElement
    }
    return ''
  }))
  return cards.map(card => parseOurTripCard(card, query)).filter((offer): offer is ObservedFlight => offer !== null)
}
