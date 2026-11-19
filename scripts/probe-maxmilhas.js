// Diagnóstico local; abre o resumo, sem enviar dados ou concluir a compra.
import { chromium } from '@playwright/test'
import { collectMaxMilhas } from '../server/flights/maxmilhas.ts'

const [origin = 'GRU', destination = 'REC', departure = '2027-02-17', inbound = '2027-02-23'] = process.argv.slice(2)
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ locale: 'pt-BR' })
  const offer = await collectMaxMilhas(page, { origin, destination, departure, inbound })
  console.log(JSON.stringify({ source: 'MaxMilhas', origin, destination, departure, inbound,
    purchaseSummaryVerified: !!offer, paymentMethod: offer?.paymentMethod,
    taxesIncluded: offer?.taxesIncluded, linkScope: offer?.linkScope, pricesAreNotExhaustive: true }))
  if (!offer) process.exitCode = 1
} catch (error) {
  console.error(error instanceof Error ? error.message.split('\n')[0] : 'Falha na consulta')
  process.exitCode = 1
} finally { await browser.close() }
