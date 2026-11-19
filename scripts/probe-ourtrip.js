// Diagnóstico de integração: não integra o coletor à interface nem realiza compras.
import { chromium } from '@playwright/test'
import { collectOurTrip, verifyOurTripSelection } from '../server/flights/ourtrip.ts'

const [origin = 'CGH', destination = 'SDU', departure = '2027-02-17', inbound = '2027-02-23'] = process.argv.slice(2)
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ locale: 'pt-BR' })
  const results = await collectOurTrip(page, { origin, destination, departure, inbound })
  const checked = results.length ? await verifyOurTripSelection(page, results[0]) : null
  console.log(JSON.stringify({ source: 'OurTrip', origin, destination, departure, inbound,
    matchingCards: results.length, airlines: [...new Set(results.map(result => result.airline))],
    includesTax: results.length > 0, purchaseSummaryVerified: !!checked, linkScope: checked?.linkScope,
    pricesAreNotExhaustive: true }))
  if (!checked) process.exitCode = 1
} catch (error) {
  console.error(error instanceof Error ? error.message.split('\n')[0] : 'Falha na consulta')
  process.exitCode = 1
} finally { await browser.close() }
