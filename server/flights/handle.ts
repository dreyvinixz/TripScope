import chromium from '@sparticuz/chromium'
import { chromium as playwrightChromium } from 'playwright-core'
import { flightDateRange } from './dateRange.ts'
import { flightSearchRequestSchema, flightSearchResponseSchema, type FlightSearchRequest } from './http.ts'
import { collectMaxMilhas } from './maxmilhas.ts'
import { collectMilhas123 } from './milhas123.ts'
import { collectOurTrip, verifyOurTripSelection } from './ourtrip.ts'
import type { FlightQuery } from './ourtrip.ts'

const providers = [
  {
    id: 'ourtrip', name: 'OurTrip', collect: async (page: Parameters<typeof collectOurTrip>[0], query: FlightQuery) => {
      const results = await collectOurTrip(page, query)
      for (const result of results) {
        const checked = await verifyOurTripSelection(page, result)
        if (checked) return [{ airline: checked.airline, priceCents: checked.priceCents, paymentMethod: 'Não informado', bookingUrl: checked.searchUrl }]
      }
      return []
    }
  },
  {
    id: 'milhas123', name: '123milhas', collect: async (page: Parameters<typeof collectOurTrip>[0], query: FlightQuery) => {
      const result = await collectMilhas123(page, query)
      return result ? [{ airline: result.airline, priceCents: result.priceCents, paymentMethod: 'Pix', bookingUrl: result.searchUrl }] : []
    }
  },
  {
    id: 'maxmilhas', name: 'MaxMilhas', collect: async (page: Parameters<typeof collectOurTrip>[0], query: FlightQuery) => {
      const result = await collectMaxMilhas(page, query)
      return result ? [{ airline: `${result.outAirline} / ${result.backAirline}`, priceCents: result.priceCents, paymentMethod: 'Pix', bookingUrl: result.searchUrl }] : []
    }
  },
] as const

async function withTimeout<T>(task: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([task, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Tempo limite da fonte.')), milliseconds)
    })])
  } finally { if (timer) clearTimeout(timer) }
}

const inaccessibleSources = [
  { id: 'decolar', name: 'Decolar', status: 'blocked' as const, message: 'Acesso automatizado bloqueado no teste de 19/11/2026.' },
  { id: 'latam', name: 'LATAM', status: 'blocked' as const, message: 'Acesso direto bloqueado no teste de 19/11/2026.' },
  { id: 'azul', name: 'Azul', status: 'blocked' as const, message: 'Acesso direto bloqueado no teste de 19/11/2026.' },
  { id: 'gol', name: 'GOL', status: 'blocked' as const, message: 'Acesso direto bloqueado no teste de 19/11/2026.' },
  { id: 'skyscanner', name: 'Skyscanner', status: 'blocked' as const, message: 'Desafio de verificação automatizada no teste de 19/11/2026.' },
  { id: 'trip', name: 'Trip.com', status: 'blocked' as const, message: 'Desafio de verificação automatizada no teste de 19/11/2026.' },
  { id: 'voopter', name: 'Voopter', status: 'not_checked' as const, message: 'Resultados foram observados, mas o vendedor final e o preço não foram validados nesta integração.' },
  { id: 'volar', name: 'Volar', status: 'not_checked' as const, message: 'Busca pode incluir aeroportos próximos; preço total da oferta não validado.' },
  { id: 'mundo', name: 'Fly Mundo', status: 'not_checked' as const, message: 'Busca não validada; nenhuma oferta foi consultada.' },
]

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
}

export async function handleFlights(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)
  let raw: unknown
  try {
    const body = await request.text()
    if (new TextEncoder().encode(body).byteLength > 4096) return json({ error: 'Requisição muito grande.' }, 413)
    raw = JSON.parse(body)
  } catch { return json({ error: 'Envie um JSON válido.' }, 400) }
  const parsed = flightSearchRequestSchema.safeParse(raw)
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? 'Dados de busca inválidos.' }, 400)
  const input: FlightSearchRequest = parsed.data
  const today = new Date().toISOString().slice(0, 10)
  let queries: FlightQuery[]
  try { queries = flightDateRange(input, input.flexibilityDays, today) }
  catch (error) { return json({ error: error instanceof Error ? error.message : 'Datas inválidas.' }, 400) }
  if (!queries.length) return json({ error: 'Não há combinações de datas válidas dentro dessa flexibilidade.' }, 400)

  const startedAt = new Date().toISOString()
  const cutoff = Date.now() + 48_000
  const sourceResults = new Map<string, { checkedDates: number; status: 'success' | 'empty' | 'error'; message: string }>()
  const offers: Array<Record<string, unknown>> = []
  let browser: Awaited<ReturnType<typeof playwrightChromium.launch>> | undefined
  try {
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (process.platform === 'win32' ? undefined : await chromium.executablePath())
    browser = await playwrightChromium.launch({ args: process.platform === 'win32' ? [] : chromium.args, executablePath, headless: true })
    // Share a single browser context — providers access different domains so
    // cookies/storage do not collide, while reducing Chromium overhead.
    const sharedContext = await browser.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    await Promise.all(providers.map(async provider => {
      const result = { checkedDates: 0, status: 'empty' as 'success' | 'empty' | 'error', message: '' }
      sourceResults.set(provider.id, result)
      try {
        let page = await sharedContext.newPage()
        for (const query of queries) {
          if (Date.now() >= cutoff) { result.message = 'Busca encerrada pelo limite de tempo; cobertura parcial.'; break }
          try {
            const search = provider.collect(page, query)
            const collected = await withTimeout(search, Math.max(1000, Math.min(12_000, cutoff - Date.now())))
            result.checkedDates++
            if (collected.length) {
              if (result.status !== 'error') result.status = 'success'
              const observedAt = new Date().toISOString()
              for (const item of collected) offers.push({
                id: `${provider.id}:${query.departure}:${query.inbound}:${offers.length}`,
                source: provider.id, sourceName: provider.name, seller: provider.name,
                origin: query.origin, destination: query.destination, departure: query.departure, inbound: query.inbound,
                airline: item.airline, priceCents: item.priceCents, currency: 'BRL', paymentMethod: item.paymentMethod,
                taxesIncluded: true, bookingUrl: item.bookingUrl, purchaseSummaryVerified: true,
                observedAt, coverage: 'partial',
              })
            }
          } catch {
            result.checkedDates++
            result.status = 'error'
            result.message = 'Não foi possível validar esta combinação; a fonte pode estar indisponível ou ter mudado.'
            await page.close().catch(() => undefined)
            if (Date.now() < cutoff) {
              const replacement = await sharedContext.newPage().catch(() => null)
              if (!replacement) break
              page = replacement
            } else break
          }
        }
        if (result.status === 'empty' && !result.message) result.message = result.checkedDates ? 'Nenhuma oferta validada nas datas consultadas.' : 'Busca não iniciada.'
      } catch {
        result.status = 'error'
        result.message = 'Não foi possível abrir a fonte neste ambiente.'
    }
    }))
  await sharedContext.close().catch(() => undefined)
} catch {
  for (const provider of providers) sourceResults.set(provider.id, { checkedDates: 0, status: 'error', message: 'Navegador de busca indisponível neste ambiente.' })
} finally { await browser?.close().catch(() => undefined) }

const sources = [
  ...providers.map(provider => {
    const result = sourceResults.get(provider.id) ?? { checkedDates: 0, status: 'error' as const, message: 'Fonte sem resposta.' }
    return {
      id: provider.id, name: provider.name, status: result.status, checkedDates: result.checkedDates,
      requestedDates: queries.length, message: result.message || (result.status === 'success' ? 'Ofertas verificadas; inventário exibido pode ser parcial.' : 'Nenhuma oferta validada.')
    }
  }),
  ...inaccessibleSources.map(source => ({ ...source, checkedDates: 0, requestedDates: queries.length })),
]
const response = flightSearchResponseSchema.safeParse({
  request: input, startedAt, finishedAt: new Date().toISOString(), sources, offers,
  coverage: 'partial', note: 'Resultados observados nas páginas consultadas. A cobertura é parcial e os preços podem mudar antes da compra; ausência de resultado não significa ausência de voos.'
})
return response.success ? json(response.data) : json({ error: 'Não foi possível validar os resultados recebidos das fontes.' }, 502)
}
