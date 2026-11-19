// Executa apenas um diagnóstico local, com no máximo duas páginas simultâneas.
import { chromium } from '@playwright/test'
import { collectOurTrip, verifyOurTripSelection } from '../server/flights/ourtrip.ts'
import { flightDateRange } from '../server/flights/dateRange.ts'
import { searchFlightRange } from '../server/flights/searchRange.ts'

const [origin = 'CGH', destination = 'SDU', departure = '2027-02-17', inbound = '2027-02-23', days = '1'] = process.argv.slice(2)
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const queries = flightDateRange({ origin, destination, departure, inbound }, Number(days), today)
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ locale: 'pt-BR' })
const controller = new AbortController()
process.once('SIGINT', () => controller.abort())
try {
  const attempts = await searchFlightRange(queries, async (query, signal) => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const page = await context.newPage()
      const abort = () => { void page.close() }
      signal.addEventListener('abort', abort, { once: true })
      try {
        const cards = await collectOurTrip(page, query)
        if (!cards.length) return []
        const lowestVisible = cards.reduce((best, offer) => offer.priceCents < best.priceCents ? offer : best)
        const checked = await verifyOurTripSelection(page, lowestVisible, reason => {
          console.error(JSON.stringify({ departure: query.departure, inbound: query.inbound, attempt, reason }))
        })
        if (!checked) throw new Error('Resumo da oferta não conferiu')
        return [checked]
      } catch (error) {
        console.error(JSON.stringify({ departure: query.departure, inbound: query.inbound, attempt,
          failure: error instanceof Error ? error.message.split('\n')[0] : 'erro' }))
        if (attempt === 2 || signal.aborted) throw error
      } finally { signal.removeEventListener('abort', abort); await page.close().catch(() => {}) }
    }
    return []
  }, controller.signal)
  console.log(JSON.stringify({ requested: queries.length, source: 'OurTrip',
    attempts: attempts.map(({ query, status, offers }) => ({ departure: query.departure, inbound: query.inbound, status, offers: offers.length })),
    note: 'Um cartão por data, escolhido entre os carregados e conferido no resumo. Isso não cobre todos os voos nem outros sites.' }))
} finally { await context.close(); await browser.close() }
