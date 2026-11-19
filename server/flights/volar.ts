import type { Page } from '@playwright/test'
import { validFlightQuery } from './ourtrip.ts'
import type { FlightQuery } from './ourtrip.ts'

export interface VolarCandidate {
  source: 'Volar'
  origin: string
  destination: string
  departure: string
  inbound: string
  airline: string
  displayedPrice: string
  currency: 'BRL'
  taxes: 'unknown'
  searchUrl: string
  details: string
}

export function volarSearchUrl(query: FlightQuery): string {
  const url = new URL('https://volar.com/pt/search')
  for (const [key, value] of Object.entries({ from: query.origin, to: query.destination,
    depart: query.departure, return: query.inbound, adults: '1', cabin: 'Y' })) url.searchParams.set(key, value)
  return url.href
}

function formattedDay(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`)
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(parsed).toLowerCase()
}

/** A Volar pode mostrar aeroportos próximos, inclusive apenas no trecho de volta. */
export function parseVolarCard(text: string, query: FlightQuery): VolarCandidate | null {
  if (!validFlightQuery(query)) return null
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.indexOf('IDA')
  const volta = lines.indexOf('VOLTA')
  const price = lines.indexOf('PREÇO')
  const departureDay = formattedDay(query.departure)
  const returnDay = formattedDay(query.inbound)
  if (ida < 0 || volta <= ida || price <= volta || !departureDay || !returnDay ||
      !lines.slice(ida, volta).some(line => line.toLowerCase().includes(departureDay)) ||
      !lines.slice(volta, price).some(line => line.toLowerCase().includes(returnDay))) return null
  const outward = lines.slice(ida, volta)
  const returning = lines.slice(volta, price)
  const outFrom = outward.indexOf(query.origin)
  const outTo = outward.indexOf(query.destination)
  const backFrom = returning.indexOf(query.destination)
  const backTo = returning.indexOf(query.origin)
  if (outFrom < 0 || outTo <= outFrom || backFrom < 0 || backTo <= backFrom) return null
  const amount = /^(\d[\d.]*(?:,\d{2})?)\s+BRL$/.exec(lines[price + 1] ?? '')
  const dateIndex = outward.findIndex(line => line.toLowerCase().includes(departureDay))
  const airline = outward[dateIndex + 1]
  if (!amount || !airline) return null
  return { ...query, source: 'Volar', airline, displayedPrice: amount[1], currency: 'BRL', taxes: 'unknown',
    searchUrl: volarSearchUrl(query), details: lines.slice(ida, price).join('\n') }
}

/** Captures visible cards only; advertised prices and sellers need independent verification. */
export async function collectVolar(page: Page, query: FlightQuery): Promise<VolarCandidate[]> {
  if (!validFlightQuery(query)) throw new Error('Rota ou datas inválidas')
  await page.goto(volarSearchUrl(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.getByRole('button', { name: 'Buscar voos', exact: true }).click({ timeout: 30000 })
  const buttons = page.getByRole('button', { name: 'Ver oferta', exact: true }).locator('visible=true')
  await buttons.first().waitFor({ timeout: 60000 })
  // Esses filtros restringem somente a ida. Cada volta ainda é validada no parser.
  for (const airport of [query.origin, query.destination]) {
    const filter = page.getByRole('button', { name: new RegExp(`^${airport} \\d`) }).locator('visible=true')
    if (await filter.count()) await filter.first().click()
  }
  // A página mostra 20 cartões por vez. O limite evita navegação ilimitada;
  // não equivale a comprovar que todas as ofertas foram consultadas.
  for (let i = 0; i < 10; i++) {
    const more = page.getByRole('button', { name: /Mostrar mais voos/i }).locator('visible=true')
    if (!await more.count()) break
    await more.click()
  }
  const body = await page.locator('body').innerText()
  if (!body.includes(query.departure.slice(0, 4)) || !body.includes(query.inbound.slice(0, 4))) throw new Error('Ano da viagem não confirmado')
  const cards = await buttons.evaluateAll(elements => elements.map(element => {
    let current: HTMLElement | null = element as HTMLElement
    while (current) {
      const text = current.innerText
      if (text.includes('IDA') && text.includes('VOLTA') && text.includes('PREÇO') &&
        (text.match(/Ver detalhes/g) ?? []).length === 1) return text
      current = current.parentElement
    }
    return ''
  }))
  return cards.map(card => parseVolarCard(card, query)).filter((offer): offer is VolarCandidate => offer !== null)
}
