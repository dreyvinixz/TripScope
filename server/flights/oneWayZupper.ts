import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

const airlines: Record<string, string> = { LA: 'LATAM', G3: 'GOL', AD: 'Azul' }

export function oneWayZupperUrl(query: OneWayQuery): string {
  if (!/^[A-Z]{3}$/.test(query.origin) || !/^[A-Z]{3}$/.test(query.destination) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(query.date) || query.origin === query.destination) throw new Error('Busca inválida')
  const url = new URL('https://zupper.com.br/resultados')
  for (const [key, value] of Object.entries({ type: 'oneWay', adultQty: '1', childrenQty: '0', infantQty: '0', onlyBusinessClass: 'false',
    slices: JSON.stringify([{ originAirport: query.origin, destinationAirport: query.destination, departureDate: query.date }]) })) url.searchParams.set(key, value)
  return url.href
}

export function parseOneWayZupperGroup(text: string, airlineCode: string, query: OneWayQuery) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const normalized = text.replace(/[–—]/g, '-')
  const totalIndex = lines.lastIndexOf('TOTAL A PAGAR')
  const total = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[totalIndex + 1] ?? '')
  if (!normalized.includes(`De: ${query.origin}`) || !normalized.includes(`Para: ${query.destination}`) ||
    !lines.includes('Taxas e impostos') || !lines.some(line => /^1\s+Adulto$/i.test(line)) || totalIndex < 0 || !total) return null
  const priceCents = Number(total[1].replaceAll('.', '')) * 100 + Number(total[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...query, airline: airlines[airlineCode] ?? 'Companhia não identificada', priceCents, bookingUrl: oneWayZupperUrl(query) }
}

export async function collectOneWayZupper(page: Page, query: OneWayQuery) {
  await page.goto(oneWayZupperUrl(query), { waitUntil: 'domcontentloaded', timeout: 25000 })
  await page.waitForFunction(() => location.pathname === '/' || /\d+ voos encontrados/i.test(document.body.innerText), null, { timeout: 5000 }).catch(() => undefined)
  if (new URL(page.url()).pathname === '/') {
    throw new Error('Zupper redirecionou a busca para a página inicial; a API de sessão exige usuário e senha.')
  }
  await page.getByText(/\d+ voos encontrados/).waitFor({ timeout: 25000 })
  const body = await page.locator('body').innerText()
  const expectedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${query.date}T12:00:00Z`))
  if (!body.includes(expectedDate) || !body.includes(`${query.origin}`) || !body.includes(`${query.destination}`) || !/1\s+adulto/i.test(body)) return null
  const groups = await page.locator('app-flight-group').all()
  const offers = []
  for (const group of groups) {
    const text = await group.innerText()
    const code = await group.locator('[data-zt="airlineLogo"]').first().getAttribute('src').then(src =>
      /\/airlines\/([A-Z0-9]{2})/.exec(src ?? '')?.[1] ?? '')
    const offer = parseOneWayZupperGroup(text, code, query)
    if (offer) offers.push(offer)
  }
  return offers.sort((a, b) => a.priceCents - b.priceCents)[0] ?? null
}
