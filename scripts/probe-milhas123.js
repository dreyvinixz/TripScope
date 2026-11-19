// Diagnóstico local; abre o resumo, mas não informa dados nem finaliza a compra.
import { chromium } from '@playwright/test'
import { collectMilhas123 } from '../server/flights/milhas123.ts'

const [origin = 'GRU', destination = 'REC', departure = '2027-02-17', inbound = '2027-02-23'] = process.argv.slice(2)
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ locale: 'pt-BR' })
  const offer = await collectMilhas123(page, { origin, destination, departure, inbound })
  console.log(JSON.stringify({ source: '123milhas', origin, destination, departure, inbound,
    purchaseSummaryVerified: !!offer, paymentMethod: offer?.paymentMethod,
    taxesIncluded: offer?.taxesIncluded, linkScope: offer?.linkScope, pricesAreNotExhaustive: true }))
  if (!offer) process.exitCode = 1
} catch (error) {
  console.error(error instanceof Error ? error.message.split('\n')[0] : 'Falha na consulta')
  process.exitCode = 1
} finally { await browser.close() }
