import type { Page } from '@playwright/test'
import { validFlightQuery, type FlightQuery } from './ourtrip.ts'

export interface Milhas123Candidate extends FlightQuery {
  outboundFlight: string
  inboundFlight: string
  airline: string
  searchUrl: string
}

export interface CheckedMilhas123Flight extends Milhas123Candidate {
  source: '123milhas'
  priceCents: number
  currency: 'BRL'
  paymentMethod: 'pix'
  taxesIncluded: true
  purchaseSummaryVerified: true
  linkScope: 'search'
}

const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const brDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
const urlDate = (date: string): string => brDate(date).replaceAll('/', '-')

export function milhas123SearchUrl(query: FlightQuery): string {
  const url = new URL('https://123milhas.com/v2/busca')
  const params: Record<string, string> = { de: query.origin, para: query.destination, ida: urlDate(query.departure),
    volta: urlDate(query.inbound), adultos: '1', criancas: '0', bebes: '0', classe: '3' }
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url.href
}

function firstFlight(lines: string[], from: string, to: string): { airline: string; number: string } | null {
  const index = lines.findIndex(line => /^voo\s+[A-Z][A-Z0-9]-?\d+$/i.test(line))
  if (index <= 0) return null
  const next = lines.findIndex((line, i) => i > index && /^voo\s+[A-Z][A-Z0-9]-?\d+$/i.test(line))
  const segment = lines.slice(index, next < 0 ? undefined : next)
  const fromIndex = segment.indexOf(from)
  const toIndex = segment.indexOf(to)
  if (fromIndex < 0 || toIndex <= fromIndex) return null
  return { airline: lines[index - 1], number: lines[index].replace(/^voo\s+/i, '').replace('-', '').toUpperCase() }
}

/** A card can list several flight combinations. Only its default selection is checked. */
export function parseMilhas123Card(text: string, query: FlightQuery): Milhas123Candidate | null {
  if (!validFlightQuery(query)) return null
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.indexOf('Ida')
  const volta = lines.indexOf('Volta')
  const total = lines.indexOf('Total no Pix')
  if (ida < 0 || volta <= ida || total <= volta || !lines.includes('Comprar') ||
      !lines.slice(ida, volta).some(line => line.includes(brDate(query.departure))) ||
      !lines.slice(volta, total).some(line => line.includes(brDate(query.inbound)))) return null
  const outward = firstFlight(lines.slice(ida, volta), query.origin, query.destination)
  const returning = firstFlight(lines.slice(volta, total), query.destination, query.origin)
  if (!outward || !returning || outward.airline !== returning.airline) return null
  return { ...query, outboundFlight: outward.number, inboundFlight: returning.number, airline: outward.airline,
    searchUrl: milhas123SearchUrl(query) }
}

/** The checkout contains cents and taxes; listing prices can be rounded and exclude fees. */
export function parseMilhas123Checkout(text: string, candidate: Milhas123Candidate): CheckedMilhas123Flight | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.indexOf('Ida')
  const volta = lines.indexOf('Volta')
  const total = lines.lastIndexOf('Total')
  const summaryDate = (date: string): string => `${Number(date.slice(8, 10))} ${months[Number(date.slice(5, 7)) - 1]} ${date.slice(2, 4)}`
  if (ida < 0 || volta <= ida || total <= volta || !lines.includes('Taxas e encargos') || !lines.includes('Continuar') ||
      !lines.includes('1 adulto') || lines[total + 1] !== 'No Pix') return null
  const out = lines.slice(ida, volta)
  const back = lines.slice(volta, total)
  if (out.indexOf(candidate.origin) < 0 || out.indexOf(candidate.destination) <= out.indexOf(candidate.origin) ||
      back.indexOf(candidate.destination) < 0 || back.indexOf(candidate.origin) <= back.indexOf(candidate.destination) ||
      !out.some(line => line.includes(summaryDate(candidate.departure))) || !back.some(line => line.includes(summaryDate(candidate.inbound))) ||
      !out.some(line => line.toUpperCase().replaceAll('-', '').includes(candidate.outboundFlight)) ||
      !back.some(line => line.toUpperCase().replaceAll('-', '').includes(candidate.inboundFlight)) ||
      !out.some(line => line.toUpperCase().includes(candidate.airline.toUpperCase())) ||
      !back.some(line => line.toUpperCase().includes(candidate.airline.toUpperCase()))) return null
  const price = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 2] ?? '')
  if (!price) return null
  const priceCents = Number(price[1].replaceAll('.', '')) * 100 + Number(price[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...candidate, source: '123milhas', priceCents, currency: 'BRL', paymentMethod: 'pix',
    taxesIncluded: true, purchaseSummaryVerified: true, linkScope: 'search' }
}

/** Opens the first visible card's checkout; it does not submit personal data or pay. */
export async function collectMilhas123(page: Page, query: FlightQuery): Promise<CheckedMilhas123Flight | null> {
  if (!validFlightQuery(query)) throw new Error('Rota ou datas inválidas')
  await page.goto(milhas123SearchUrl(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  const buy = page.getByRole('button', { name: 'Comprar', exact: true }).locator('visible=true').first()
  await buy.waitFor({ timeout: 60000 })
  const card = await buy.evaluate(element => {
    let current: HTMLElement | null = element as HTMLElement
    while (current) {
      const text = current.innerText
      if (text.includes('Ida') && text.includes('Volta') && text.includes('Total no Pix') &&
          (text.match(/Comprar/g) ?? []).length === 1) return text
      current = current.parentElement
    }
    return ''
  })
  const candidate = parseMilhas123Card(card, query)
  if (!candidate) return null
  await buy.click()
  await page.getByText('Resumo financeiro', { exact: true }).waitFor({ timeout: 30000 })
  await page.getByText('Taxas e encargos', { exact: true }).waitFor({ timeout: 30000 })
  if (new URL(page.url()).hostname !== '123milhas.com' || !new URL(page.url()).pathname.startsWith('/voos/checkout')) return null
  return parseMilhas123Checkout(await page.locator('body').innerText(), candidate)
}
