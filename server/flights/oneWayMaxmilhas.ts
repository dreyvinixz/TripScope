import type { Page } from 'playwright-core'

export interface OneWayQuery { origin: string; destination: string; date: string }
export interface OneWayOffer extends OneWayQuery { airline: string; priceCents: number; bookingUrl: string }

export function oneWayMaxmilhasUrl(query: OneWayQuery): string {
  if (!/^[A-Z]{3}$/.test(query.origin) || !/^[A-Z]{3}$/.test(query.destination) || !/^\d{4}-\d{2}-\d{2}$/.test(query.date)) throw new Error('Busca inválida')
  return `https://www.maxmilhas.com.br/busca-passagens-aereas/OW/${query.origin}/${query.destination}/${query.date}/1/0/0/EC`
}

/** Aceita somente o resumo de uma viagem de ida com aeroportos e preço total confirmados. */
export function parseOneWayMaxmilhasSummary(text: string, query: OneWayQuery): OneWayOffer | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const ida = lines.findIndex(line => /^Ida\s*•/.test(line))
  const total = lines.lastIndexOf('Valor total')
  const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  const expectedDate = `${Number(query.date.slice(8, 10))} ${months[Number(query.date.slice(5, 7)) - 1]} ${query.date.slice(0, 4)}`
  if (ida < 0 || total <= ida || !lines.some(line => /1 adulto/i.test(line)) || !lines.includes('Taxa de embarque') ||
    !lines.includes('Taxa de emissão') || !lines.some(line => /desconto:\s*no pix/i.test(line)) || !lines.includes('Comprar agora') ||
    !lines.slice(ida, total).some(line => line.toLocaleLowerCase('pt-BR').replace(/^0/, '').includes(expectedDate))) return null
  const section = lines.slice(ida, total)
  const from = section.findIndex(line => line.startsWith(`${query.origin} -`))
  const to = section.findIndex(line => line.startsWith(`${query.destination} -`))
  const carrier = section.find(line => / • [A-Z0-9]{2}\d+/.test(line))?.split(' • ')[0]
  const amount = /^R\$\s*([\d.]+),(\d{2})$/.exec(lines[total + 1] ?? '')
  if (from < 0 || to <= from || !carrier || !amount) return null
  const priceCents = Number(amount[1].replaceAll('.', '')) * 100 + Number(amount[2])
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0) return null
  return { ...query, airline: carrier, priceCents, bookingUrl: oneWayMaxmilhasUrl(query) }
}

export async function collectOneWayMaxmilhas(page: Page, query: OneWayQuery): Promise<OneWayOffer | null> {
  await page.goto(oneWayMaxmilhasUrl(query), { waitUntil: 'domcontentloaded', timeout: 30000 })
  const buy = page.getByRole('button', { name: 'Comprar', exact: true }).locator('visible=true').first()
  await buy.waitFor({ timeout: 45000 })
  await buy.click()
  await page.getByText('Comprar agora', { exact: true }).locator('visible=true').waitFor({ timeout: 30000 })
  const url = new URL(page.url())
  if (url.hostname !== 'www.maxmilhas.com.br' || !url.pathname.startsWith('/busca-passagens-aereas/pre-checkout')) return null
  return parseOneWayMaxmilhasSummary(await page.locator('body').innerText(), query)
}
