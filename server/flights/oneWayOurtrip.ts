import type { Page } from 'playwright-core'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

export function oneWayOurtripUrl(query: OneWayQuery): string {
  const url = new URL('https://ourtrip.com.br/busca')
  for (const [key, value] of Object.entries({ type: 'flights', tripType: 'oneway', cabinClass: 'economy', passengers: '1-0-0', origin: query.origin, destination: query.destination, departureDate: query.date })) url.searchParams.set(key, value)
  return url.href
}

export async function collectOneWayOurtrip(page: Page, query: OneWayQuery) {
  await page.goto(oneWayOurtripUrl(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.getByText('Selecione seu Voo de Ida', { exact: true }).waitFor({ timeout: 45000 })
  const cheapest = page.getByRole('button', { name: /Mais barato/ }).first()
  const text = await cheapest.innerText()
  const price = /R\$\s*([\d.]+,\d{2})/.exec(text)?.[1]
  if (!price) return null
  const match = page.getByText(`R$ ${price}`, { exact: true }).filter({ visible: true }).last()
  await match.click().catch(() => { throw new Error('OurTrip: timeout ao abrir o preço da oferta.') })
  await page.getByText('Selecionar', { exact: true }).filter({ visible: true }).last().click()
    .catch(() => { throw new Error('OurTrip: timeout no botão Selecionar.') })
  const dialog = page.getByRole('dialog').filter({ visible: true })
  await dialog.waitFor({ timeout: 15000 })
  const lines = (await dialog.innerText()).split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const total = lines.lastIndexOf('Total')
  const ida = lines.indexOf('Ida')
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(new Date(`${query.date}T12:00:00Z`)).replace('.', '')
  const date = `${query.date.slice(8, 10)} de ${month}, ${query.date.slice(0, 4)}`
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 1] ?? '')
  if (!lines.includes('Só ida') || !lines.includes('1 passageiro') || !lines.includes('Econômica') || !lines.includes('Taxas incluídas') ||
    !lines.includes('Finalizar compra') || ida < 0 || total <= ida || !lines.slice(ida, total).includes(date) ||
    lines.indexOf(query.origin, ida) < ida || lines.indexOf(query.destination, ida) <= lines.indexOf(query.origin, ida) || !amount) return null
  const priceCents = Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...query, airline: 'Companhia informada no vendedor', priceCents, bookingUrl: oneWayOurtripUrl(query) }
}
