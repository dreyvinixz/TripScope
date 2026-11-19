import { chromium, type Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

export function oneWayDecolarUrl(query: OneWayQuery): string {
  if (!/^[A-Z]{3}$/.test(query.origin) || !/^[A-Z]{3}$/.test(query.destination) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(query.date) || query.origin === query.destination) throw new Error('Busca inválida')
  return `https://www.decolar.com/shop/flights/results/oneway/${query.origin}/${query.destination}/${query.date}/1/0/0`
}

export function parseOneWayDecolarCard(text: string, airline: string, query: OneWayQuery) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const departure = lines.indexOf('IDA')
  const origin = lines.indexOf(query.origin, departure + 1)
  const destination = lines.indexOf(query.destination, origin + 1)
  const date = new Date(`${query.date}T12:00:00Z`)
  const dateLabel = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(date).replace(/\s+de\s+/g, ' ').replaceAll('.', '').toLowerCase()
  const cardDate = (lines[departure + 1] ?? '').replaceAll('.', '').toLowerCase()
  const finalIndex = lines.indexOf('Preço final')
  const match = /^R\$\s*([\d.]+)(?:,(\d{2}))?$/.exec(lines[finalIndex + 1] ?? '')
  if (departure < 0 || origin < 0 || destination <= origin || !cardDate.includes(dateLabel) ||
    lines.includes('VOLTA') || !lines.includes('Comprar') || finalIndex < 0 || !match || !airline.trim()) return null
  const priceCents = Number(match[1].replaceAll('.', '')) * 100 + Number(match[2] ?? '00')
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...query, airline: airline.trim(), seller: 'Decolar', priceCents, bookingUrl: oneWayDecolarUrl(query) }
}

async function collectFromPage(page: Page, query: OneWayQuery) {
  const url = oneWayDecolarUrl(query)
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 })
  if (!response?.ok()) throw new Error('Decolar não disponibilizou a pesquisa nesta sessão.')
  await page.locator('cluster').first().waitFor({ timeout: 25000 })
  if (new URL(page.url()).pathname !== new URL(url).pathname) throw new Error('Decolar não confirmou a pesquisa solicitada.')
  const cards = await page.locator('cluster').evaluateAll(elements => elements.map(element => ({
    text: (element as HTMLElement).innerText,
    airline: element.querySelector('img[alt]')?.getAttribute('alt') ?? '',
  })))
  return cards.map(card => parseOneWayDecolarCard(card.text, card.airline, query))
    .filter((offer): offer is NonNullable<typeof offer> => offer !== null)
    .sort((a, b) => a.priceCents - b.priceCents)[0] ?? null
}

export async function collectOneWayDecolar(page: Page, query: OneWayQuery, remoteUrl?: string) {
  if (!remoteUrl) return collectFromPage(page, query)
  const remote = await chromium.connectOverCDP(remoteUrl, { timeout: 10000 })
    .catch(() => { throw new Error('Não foi possível conectar ao navegador remoto da Decolar.') })
  let remotePage: Page | undefined
  try {
    const context = remote.contexts()[0]
    if (!context) throw new Error('Navegador remoto sem contexto disponível.')
    remotePage = await context.newPage()
    return await collectFromPage(remotePage, query)
  } finally {
    await remotePage?.close().catch(() => undefined)
    await remote.close().catch(() => undefined)
  }
}
