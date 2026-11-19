import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

export function oneWayGoogleFlightsUrl(query: OneWayQuery): string {
  if (!/^[A-Z]{3}$/.test(query.origin) || !/^[A-Z]{3}$/.test(query.destination) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(query.date) || query.origin === query.destination) throw new Error('Busca inválida')
  const bytes = new Uint8Array([
    8, 28, 16, 2, 26, 30, 18, 10, ...query.date.split('').map(char => char.charCodeAt(0)),
    106, 7, 8, 1, 18, 3, ...query.origin.split('').map(char => char.charCodeAt(0)),
    114, 7, 8, 1, 18, 3, ...query.destination.split('').map(char => char.charCodeAt(0)),
    64, 1, 72, 1, 112, 1, 130, 1, 11, 8, 255, 255, 255, 255, 255, 255, 255, 255, 255, 1, 152, 1, 2,
  ])
  const tfs = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  return `https://www.google.com/travel/flights/search?tfs=${tfs}&hl=pt-BR&curr=BRL`
}

export function parseOneWayGoogleCard(text: string, query: OneWayQuery) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const routeIndex = lines.findIndex(line => line.replace(/[–—\s]/g, '-').includes(`${query.origin}-${query.destination}`))
  const priceText = text.match(/R\$\s*([\d.]+)(?:,(\d{2}))?/)
  if (routeIndex < 0 || !priceText) return null
  const priceCents = Number(priceText[1].replaceAll('.', '')) * 100 + Number(priceText[2] ?? '00')
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  const airline = lines.slice(0, routeIndex).reverse().find(line =>
    !/^\d{1,2}:\d{2}$/.test(line) && !/^\d+h(?:\s|$)/.test(line) &&
    !/\bparadas?\b|\b\d+\s*kg\s*co2e\b|emiss(ões|oes)/i.test(line) && line !== '–' && line !== '-')
  if (!airline) return null
  return { ...query, airline: airline.replace(/\s*Operado por.*/i, '').trim(), priceCents, bookingUrl: oneWayGoogleFlightsUrl(query) }
}

export function cheapestGoogleOffersByAirline(cards: string[], query: OneWayQuery) {
  const byAirline = new Map<string, NonNullable<ReturnType<typeof parseOneWayGoogleCard>>>()
  for (const card of cards) {
    const offer = parseOneWayGoogleCard(card, query)
    if (!offer?.airline) continue
    const key = offer.airline.toLocaleLowerCase('pt-BR')
    const current = byAirline.get(key)
    if (!current || offer.priceCents < current.priceCents) byAirline.set(key, offer)
  }
  return [...byAirline.values()].sort((a, b) => a.priceCents - b.priceCents)
}

export async function collectOneWayGoogleFlights(page: Page, query: OneWayQuery) {
  const url = oneWayGoogleFlightsUrl(query)
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 })
  await page.locator('div.KhL0De').first().waitFor({ timeout: 25000 })
  const body = await page.locator('body').innerText()
  if (!body.includes(query.date)) return []
  const cards = await page.locator('div.KhL0De').allInnerTexts()
  return cheapestGoogleOffersByAirline(cards, query)
}
