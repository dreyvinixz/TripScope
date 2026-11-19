import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

export function oneWay123Url(query: OneWayQuery): string {
  const url = new URL('https://123milhas.com/v2/busca')
  const date = `${query.date.slice(8, 10)}-${query.date.slice(5, 7)}-${query.date.slice(0, 4)}`
  for (const [key, value] of Object.entries({ de: query.origin, para: query.destination, ida: date, adultos: '1', criancas: '0', bebes: '0', classe: '3' })) url.searchParams.set(key, value)
  return url.href
}

export async function collectOneWay123(page: Page, query: OneWayQuery) {
  await page.goto(oneWay123Url(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.getByRole('button', { name: 'Comprar', exact: true }).locator('visible=true').first().click({ timeout: 45000 })
  await page.getByText('Taxas e encargos', { exact: true }).waitFor({ timeout: 30000 })
  const url = new URL(page.url())
  if (url.hostname !== '123milhas.com' || !url.pathname.startsWith('/voos/checkout')) return null
  const lines = (await page.locator('body').innerText()).split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.indexOf('Ida')
  const total = lines.lastIndexOf('Total')
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  const date = `${query.date.slice(8, 10)} ${months[Number(query.date.slice(5, 7)) - 1]} ${query.date.slice(2, 4)}`
  const carrier = lines.slice(ida, total).find(line => /\| Voo [A-Z0-9]{2}-?\d+/i.test(line))?.split(' | ')[0]
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 2] ?? '')
  if (ida < 0 || total <= ida || lines[ida + 1] !== query.origin || lines[ida + 2] !== query.destination ||
    !lines.slice(ida, total).some(line => line.toLowerCase().includes(date)) || !lines.includes('1 adulto') ||
    lines[total + 1] !== 'No Pix' || !amount || !carrier) return null
  const priceCents = Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...query, airline: carrier, priceCents, bookingUrl: oneWay123Url(query) }
}
