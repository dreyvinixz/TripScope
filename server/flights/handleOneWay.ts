import chromium from '@sparticuz/chromium'
import { chromium as playwright } from 'playwright-core'
import { oneWayRequestSchema, oneWayResponseSchema } from '../../src/types/oneWayFlights.ts'
import { oneWayDates } from './oneWayRange.ts'
import { collectOneWayMaxmilhas } from './oneWayMaxmilhas.ts'
import { collectOneWay123 } from './oneWay123.ts'
import { collectOneWayOurtrip } from './oneWayOurtrip.ts'

const json = (data: unknown, status = 200): Response => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
})

export async function handleOneWay(request: Request): Promise<Response> {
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
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (process.platform === 'win32' ? undefined : await chromium.executablePath())
    browser = await playwright.launch({ args: process.platform === 'win32' ? [] : chromium.args, executablePath, headless: true })
    const providers = [{ name: 'MaxMilhas' as const, collect: collectOneWayMaxmilhas }, { name: '123milhas' as const, collect: collectOneWay123 }, { name: 'OurTrip' as const, collect: collectOneWayOurtrip }]
    const attempts = await Promise.all(providers.map(async provider => {
      const page = await browser!.newPage({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
      try {
        const timeout = setTimeout(() => { void page.close().catch(() => undefined) }, 48000)
        let offer
        try { offer = await provider.collect(page, query) }
        finally { clearTimeout(timeout) }
        return { name: provider.name, status: offer ? 'success' as const : 'empty' as const, offer: offer ? { ...offer, source: provider.name } : null }
      } catch { return { name: provider.name, status: 'error' as const, offer: null } }
      finally { await page.close().catch(() => undefined) }
    }))
    const offers = attempts.flatMap(attempt => attempt.offer ? [attempt.offer] : [])
    return json(oneWayResponseSchema.parse({ date: query.date, status: offers.length ? 'success' : attempts.some(a => a.status === 'error') ? 'error' : 'empty',
      message: offers.length ? 'Ofertas encontradas; a cobertura é parcial.' : 'Nenhuma oferta pôde ser validada.', offers, sources: attempts }))
  } catch (error) {
    console.error('flight_browser_unavailable', error instanceof Error ? error.message : 'erro desconhecido')
    return json({ date: query.date, status: 'error', message: 'O serviço de pesquisa não conseguiu iniciar o navegador. Tente novamente mais tarde.', offers: [], sources: [] })
  } finally { await browser?.close().catch(() => undefined) }
}
