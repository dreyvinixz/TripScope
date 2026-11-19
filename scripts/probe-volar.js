// Diagnóstico local; os valores de Volar não são usados na interface.
import { chromium } from '@playwright/test'
import { collectVolar } from '../server/flights/volar.ts'

const [origin = 'CGH', destination = 'SDU', departure = '2027-02-17', inbound = '2027-02-23'] = process.argv.slice(2)
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ locale: 'pt-BR' })
  const offers = await collectVolar(page, { origin, destination, departure, inbound })
  console.log(JSON.stringify({ source: 'Volar', origin, destination, departure, inbound,
    matchingCards: offers.length, airlines: [...new Set(offers.map(offer => offer.airline))],
    taxes: 'unknown', pricesAreNotExhaustive: true }))
} catch (error) {
  console.error(error instanceof Error ? error.message.split('\n')[0] : 'Falha na consulta')
  process.exitCode = 1
} finally { await browser.close() }
