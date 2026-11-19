import chromium from '@sparticuz/chromium'
import { chromium as playwright } from 'playwright-core'
import type { Browser, Page } from 'playwright-core'
import { oneWayRequestSchema, oneWayResponseSchema, type OneWayOffer } from '../../src/types/oneWayFlights.ts'
import { oneWayDates } from './oneWayRange.ts'
import { collectOneWayMaxmilhas } from './oneWayMaxmilhas.ts'
import { collectOneWay123 } from './oneWay123.ts'
import { collectOneWayOurtrip } from './oneWayOurtrip.ts'
import { collectOneWayGoogleFlights } from './oneWayGoogle.ts'
import { collectOneWayZupper } from './oneWayZupper.ts'
import { collectOneWayVoopter } from './oneWayVoopter.ts'
import { collectOneWayVolar } from './oneWayVolar.ts'
import { collectOneWayGol } from './oneWayGol.ts'
import { collectOneWayDecolar } from './oneWayDecolar.ts'
import type { OneWayQuery } from './oneWayMaxmilhas.ts'

const json = (data: unknown, status = 200): Response => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
})

const PROVIDER_TIMEOUT_MS = 48_000
const MAX_CONCURRENT_PROVIDERS = 3
const summarizedError = (error: unknown) => (error instanceof Error ? error.message : 'erro desconhecido').split('\n', 1)[0].slice(0, 240)
type CollectedOffer = Omit<OneWayOffer, 'source'>
type ProviderName = OneWayOffer['source']
type OneWayProvider = {
  name: ProviderName
  collect: (page: Page, query: OneWayQuery) => Promise<CollectedOffer | CollectedOffer[] | null>
}

function isCollectedOfferArray(value: CollectedOffer | CollectedOffer[] | null): value is CollectedOffer[] {
  return Array.isArray(value)
}

async function withProviderTimeout<T>(task: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([task, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Tempo limite do vendedor.')), ms)
    })])
  } finally { if (timer) clearTimeout(timer) }
}

export async function createFlightBrowser(): Promise<Browser> {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (process.platform === 'win32' ? undefined : await chromium.executablePath())
  return playwright.launch({ args: process.platform === 'win32' ? [] : chromium.args, executablePath, headless: true })
}

export async function handleOneWay(request: Request, sharedBrowser?: Browser): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)
  let body: unknown
  try {
    const text = await request.text()
    if (new TextEncoder().encode(text).length > 4096) return json({ error: 'Requisição muito grande.' }, 413)
    body = JSON.parse(text)
  } catch { return json({ error: 'Dados inválidos.' }, 400) }
  const parsed = oneWayRequestSchema.safeParse(body)
  if (!parsed.success) return json({ error: 'Informe aeroportos e data válidos.' }, 400)
  const query = parsed.data
  try { oneWayDates(query.date, query.date, new Date().toISOString().slice(0, 10)) }
  catch { return json({ error: 'Data inválida ou no passado.' }, 400) }
  let browser: Awaited<ReturnType<typeof playwright.launch>> | undefined
  try {
    browser = sharedBrowser ?? await createFlightBrowser()
    const providers: OneWayProvider[] = [
      { name: 'Google Flights' as const, collect: collectOneWayGoogleFlights },
      { name: 'Zupper' as const, collect: collectOneWayZupper },
      { name: 'Voopter' as const, collect: collectOneWayVoopter },
      { name: 'Volar' as const, collect: collectOneWayVolar },
      { name: 'MaxMilhas' as const, collect: collectOneWayMaxmilhas },
      { name: '123milhas' as const, collect: collectOneWay123 },
      { name: 'OurTrip' as const, collect: collectOneWayOurtrip },
      { name: 'GOL' as const, collect: collectOneWayGol },
      { name: 'Decolar' as const, collect: (page, query) => collectOneWayDecolar(page, query, process.env.DECOLAR_BROWSER_CDP_URL) },
    ]
    // Use a single shared context — avoids creating separate browser contexts per
    // provider, reducing Chromium process overhead while keeping page isolation.
    const context = await browser.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    const runProvider = async (provider: typeof providers[number]) => {
      const page = await context.newPage()
      try {
        const collected = await withProviderTimeout(provider.collect(page, query), PROVIDER_TIMEOUT_MS)
        const found: CollectedOffer[] = collected === null ? [] : isCollectedOfferArray(collected) ? collected : [collected]
        const offers = found.map(offer => ({ ...offer, source: provider.name }))
        return { name: provider.name, status: offers.length ? 'success' as const : 'empty' as const, offers }
      } catch (error) {
        console.error('flight_provider_error', provider.name, summarizedError(error))
        return { name: provider.name, status: 'error' as const, offers: [] }
      }
      finally { await page.close().catch(() => undefined) }
    }
    // Google's results page is heavier; load it alone before opening the direct sellers.
    const googleFlights = providers.find(provider => provider.name === 'Google Flights')
    const remainingProviders = providers.filter(provider => provider.name !== 'Google Flights')
    const googleResult = googleFlights ? [await runProvider(googleFlights)] : []
    const sellerResults = []
    for (let index = 0; index < remainingProviders.length; index += MAX_CONCURRENT_PROVIDERS) {
      sellerResults.push(...await Promise.all(remainingProviders.slice(index, index + MAX_CONCURRENT_PROVIDERS).map(runProvider)))
    }
    const attempts = [...googleResult, ...sellerResults]
    await context.close().catch(() => undefined)
    const offers = attempts.flatMap(attempt => attempt.offers)
    return json(oneWayResponseSchema.parse({ date: query.date, status: offers.length ? 'success' : attempts.some(a => a.status === 'error') ? 'error' : 'empty',
      message: offers.length ? 'Ofertas encontradas; a cobertura é parcial.' : 'Nenhuma oferta pôde ser validada.', offers, sources: attempts }))
  } catch (error) {
    console.error('flight_browser_unavailable', summarizedError(error))
    return json({ date: query.date, status: 'error', message: 'O serviço de pesquisa não conseguiu iniciar o navegador. Tente novamente mais tarde.', offers: [], sources: [] })
  } finally { if (!sharedBrowser) await browser?.close().catch(() => undefined) }
}
