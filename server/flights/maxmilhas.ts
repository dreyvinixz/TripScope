import type { Page } from '@playwright/test'
import { validFlightQuery, type FlightQuery } from './ourtrip.ts'

export interface MaxMilhasCandidate extends FlightQuery {
  outAirline: string
  backAirline: string
  outDeparture: string
  outArrival: string
  backDeparture: string
  backArrival: string
  priceCents: number
  searchUrl: string
}

export interface CheckedMaxMilhasFlight extends MaxMilhasCandidate {
  source: 'MaxMilhas'
  currency: 'BRL'
  paymentMethod: 'pix'
  taxesIncluded: true
  purchaseSummaryVerified: true
  linkScope: 'search'
}

const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const shortDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(2, 4)}`
const longDate = (date: string): string => `${Number(date.slice(8, 10))} ${months[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
const normalize = (value: string): string => value.normalize('NFC').toLocaleLowerCase('pt-BR')

export function maxMilhasSearchUrl(query: FlightQuery): string {
  if (!validFlightQuery(query)) throw new Error('Rota ou datas inválidas')
  return `https://www.maxmilhas.com.br/busca-passagens-aereas/RT/${query.origin}/${query.destination}/${query.departure}/${query.inbound}/1/0/0/EC`
}

function segment(lines: string[], from: string, to: string): { airline: string; departure: string; arrival: string } | null {
  const fromIndex = lines.indexOf(from)
  const toIndex = lines.indexOf(to, fromIndex + 1)
  if (fromIndex <= 0 || toIndex <= fromIndex || !/^\d{2}:\d{2}$/.test(lines[fromIndex + 1] ?? '') ||
      !/^\d{2}:\d{2}$/.test(lines[toIndex + 1] ?? '')) return null
  return { airline: lines[fromIndex - 1], departure: lines[fromIndex + 1], arrival: lines[toIndex + 1] }
}

export function parseMaxMilhasCard(text: string, query: FlightQuery): MaxMilhasCandidate | null {
  if (!validFlightQuery(query)) return null
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.findIndex(line => /^ida\s*-/i.test(line))
  const volta = lines.findIndex(line => /^volta\s*-/i.test(line))
  const total = lines.lastIndexOf('Valor total')
  if (ida < 0 || volta <= ida || total <= volta || !lines[ida].includes(shortDate(query.departure)) ||
      !lines[volta].includes(shortDate(query.inbound)) || !lines.includes('Taxas e encargos') ||
      !lines.includes('No PIX') || !lines.includes('Comprar')) return null
  const out = segment(lines.slice(ida, volta), query.origin, query.destination)
  const back = segment(lines.slice(volta, total), query.destination, query.origin)
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 1] ?? '')
  if (!out || !back || !amount) return null
  const priceCents = Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...query, outAirline: out.airline, backAirline: back.airline, outDeparture: out.departure, outArrival: out.arrival,
    backDeparture: back.departure, backArrival: back.arrival, priceCents, searchUrl: maxMilhasSearchUrl(query) }
}

export function parseMaxMilhasCheckout(text: string, candidate: MaxMilhasCandidate): CheckedMaxMilhasFlight | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.findIndex(line => /^Ida\s*•/.test(line))
  const volta = lines.findIndex(line => /^Volta\s*•/.test(line))
  const total = lines.lastIndexOf('Valor total')
  if (ida < 0 || volta <= ida || total <= volta || !lines.some(line => /1 adulto/i.test(line)) ||
      !lines.includes('Taxa de embarque') || !lines.includes('Taxa de emissão') ||
      !lines.some(line => /desconto:\s*no pix/i.test(line)) || !lines.includes('Comprar agora')) return null
  const out = lines.slice(ida, volta)
  const back = lines.slice(volta, total)
  const hasAirport = (section: string[], code: string): boolean => section.some(line => line.startsWith(`${code} -`))
  if (!out.some(line => normalize(line).includes(longDate(candidate.departure))) ||
      !back.some(line => normalize(line).includes(longDate(candidate.inbound))) ||
      !hasAirport(out, candidate.origin) || !hasAirport(out, candidate.destination) ||
      !hasAirport(back, candidate.destination) || !hasAirport(back, candidate.origin) ||
      !out.includes(candidate.outDeparture) || !out.includes(candidate.outArrival) ||
      !back.includes(candidate.backDeparture) || !back.includes(candidate.backArrival) ||
      !out.some(line => normalize(line).includes(normalize(candidate.outAirline))) ||
      !back.some(line => normalize(line).includes(normalize(candidate.backAirline)))) return null
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 1] ?? '')
  if (!amount || Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2]) !== candidate.priceCents) return null
  return { ...candidate, source: 'MaxMilhas', currency: 'BRL', paymentMethod: 'pix', taxesIncluded: true,
    purchaseSummaryVerified: true, linkScope: 'search' }
}

export async function collectMaxMilhas(page: Page, query: FlightQuery): Promise<CheckedMaxMilhasFlight | null> {
  await page.goto(maxMilhasSearchUrl(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  const buy = page.getByRole('button', { name: 'Comprar', exact: true }).locator('visible=true').first()
  await buy.waitFor({ timeout: 60000 })
  const card = await buy.evaluate(element => {
    let current: HTMLElement | null = element as HTMLElement
    while (current) {
      const text = current.innerText
      if (/Ida\s*-/.test(text) && /Volta\s*-/.test(text) && text.includes('Valor total') &&
          (text.match(/Comprar/g) ?? []).length === 1) return text
      current = current.parentElement
    }
    return ''
  })
  const candidate = parseMaxMilhasCard(card, query)
  if (!candidate) return null
  await buy.click()
  await page.getByText('Comprar agora', { exact: true }).locator('visible=true').waitFor({ timeout: 30000 })
  const url = new URL(page.url())
  if (url.hostname !== 'www.maxmilhas.com.br' || !url.pathname.startsWith('/busca-passagens-aereas/pre-checkout')) return null
  return parseMaxMilhasCheckout(await page.locator('body').innerText(), candidate)
}
