import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

function dateLabels(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return [
    `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
    new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, month - 1, day))).toLocaleLowerCase('pt-BR'),
    new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, month - 1, day))).toLocaleLowerCase('pt-BR'),
  ]
}

export function parseOneWayGolResults(body: string, bookingUrl: string, query: OneWayQuery) {
  let url: URL
  try { url = new URL(bookingUrl) } catch { return null }
  if (url.protocol !== 'https:' || (url.hostname !== 'voegol.com.br' && !url.hostname.endsWith('.voegol.com.br'))) return null
  const normalized = body.replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
  const [fullDate, longDate, shortDate] = dateLabels(query.date)
  const routePattern = new RegExp(`${query.origin}\\s*(?:→|➜|[-–])\\s*${query.destination}`, 'i')
  const queryMatchesResult = routePattern.test(body) && [fullDate, longDate, shortDate].some(label => normalized.includes(label))
  if (!queryMatchesResult || !/escolha.{0,30}(?:voo|passagem)|resultado.{0,20}(?:voo|busca)/i.test(body)) return null

  const prices = [...body.matchAll(/R\$\s*([\d.]+)(?:\s*,\s*(\d{2}))?/gi)]
    .map(match => Number(match[1].replaceAll('.', '')) * 100 + Number(match[2] ?? '00'))
    .filter(price => Number.isSafeInteger(price) && price > 0)
  if (!prices.length) return null
  return { ...query, airline: 'GOL', seller: 'GOL', priceCents: Math.min(...prices), bookingUrl: url.href }
}

export async function collectOneWayGol(page: Page, query: OneWayQuery) {
  const response = await page.goto('https://www.voegol.com.br/motor-de-busca', { waitUntil: 'domcontentloaded', timeout: 25000 })
  const oneWay = page.locator('#edit-route-type-option-type-one-way-return')
  if (!await oneWay.count()) {
    const title = await page.title().catch(() => '')
    const blocked = /access denied|403|captcha|robot check|verify you are human/i.test(await page.locator('body').innerText().catch(() => ''))
    console.error('gol_form_unavailable', { status: response?.status() ?? null, title, blocked })
    throw new Error('O formulário de busca da GOL não ficou disponível nesta sessão.')
  }
  await oneWay.check({ force: true })
  await page.locator('#edit-origin').selectOption(query.origin)
  await page.locator('#edit-destiny').selectOption(query.destination)
  const [year, month, day] = query.date.split('-')
  await page.locator('#edit-departure-date').fill(`${day}/${month}/${year}`)
  await page.getByRole('button', { name: 'Adicionar um adulto', exact: true }).click({ force: true })
  await page.getByRole('button', { name: 'Fechar seleção de clientes', exact: true }).click({ force: true })
  await page.getByRole('button', { name: 'Buscar voos', exact: true }).click({ force: true })
  await page.waitForFunction(() => /escolha.{0,30}(?:voo|passagem)|resultado.{0,20}(?:voo|busca)/i.test(document.body.innerText), undefined, { timeout: 35000 })
  const body = await page.locator('body').innerText()
  const offer = parseOneWayGolResults(body, page.url(), query)
  if (!offer) throw new Error('GOL não exibiu preço de ida com rota e data exatas.')
  return offer
}
