// Diagnóstico manual de fontes. Não é usado pela aplicação nem compra passagens.
// Exemplo: node scripts/probe-flight-providers.js CGH SDU 2027-02-17 2027-02-23
import { chromium } from '@playwright/test'

const [origin = 'CGH', destination = 'SDU', departure = '2027-02-17', inbound = '2027-02-23'] = process.argv.slice(2)
if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination ||
    !/^\d{4}-\d{2}-\d{2}$/.test(departure) || !/^\d{4}-\d{2}-\d{2}$/.test(inbound) || inbound < departure) {
  throw new Error('Informe origem e destino IATA distintos, ida e volta no formato AAAA-MM-DD.')
}

const search = new URL(`https://voopter.com.br/passagens-aereas-de-origem/${origin}/para-destino/${destination}`)
for (const [key, value] of Object.entries({
  'origin-airport': origin, 'destination-airport': destination, 'departure-date': departure,
  'return-date': inbound, 'quantity-of-adults': '1', 'quantity-of-children': '0',
  'quantity-of-babies': '0', 'total-expected-requests': '2',
})) search.searchParams.set(key, value)

const sources = [
  ['Decolar', 'https://www.decolar.com/passagens-aereas/'],
  ['LATAM', 'https://www.latamairlines.com/br/pt'],
  ['Azul', 'https://www.voeazul.com.br/br/pt/home'],
  ['GOL', 'https://www.voegol.com.br/'],
  ['Skyscanner', 'https://www.skyscanner.com.br/transporte/passagens-aereas/sao/rio/270115/270122/'],
  ['Trip.com', 'https://br.trip.com/flights/sao-paulo-to-rio-de-janeiro/airfares-SAO-RIO/'],
]

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ locale: 'pt-BR' })
try {
  for (const [name, url] of sources) {
    const page = await context.newPage()
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
      await page.waitForTimeout(2000)
      const title = await page.title()
      const body = (await page.locator('body').innerText()).slice(0, 600)
      const challenge = /robot|captcha|verification|access denied|verifica[çc][ãa]o/i.test(`${title} ${body}`)
      console.log(JSON.stringify({ source: name, http: response?.status(), title, challenge, evidence: 'página inicial ou rota, não oferta validada' }))
    } catch (error) {
      console.log(JSON.stringify({ source: name, error: error instanceof Error ? error.message.split('\n')[0] : 'erro' }))
    } finally { await page.close() }
  }

  const page = await context.newPage()
  try {
    await page.goto(search.href, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.getByText(/veja mais/i).first().waitFor({ timeout: 60000 })
    // A fonte pode continuar adicionando vendedores depois de mostrar o primeiro resultado.
    const finished = await page.getByText(/melhores preços encontrados/i).waitFor({ timeout: 45000 }).then(() => true, () => false)
    const cheapest = page.getByText(/mais barato/i).first()
    await cheapest.click()
    const details = page.getByText(/veja mais/i).first()
    await details.click()
    await page.getByRole('button', { name: /ver no site/i }).first().waitFor({ timeout: 10000 })
    const dateBr = date => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
    const text = await page.locator('body').innerText()
    const sellers = await page.getByRole('button', { name: /ver no site/i }).allInnerTexts()
    console.log(JSON.stringify({ source: 'Voopter', searchUrl: search.href, finished, origin, destination,
      requestedDatesVisible: text.includes(dateBr(departure)) && text.includes(dateBr(inbound)),
      sellers: sellers.map(s => s.replace(/\s+/g, ' ').trim()),
      evidence: 'resultado de comparação observado; botão do vendedor exige verificação separada' }))
  } catch (error) {
    console.log(JSON.stringify({ source: 'Voopter', error: error instanceof Error ? error.message.split('\n')[0] : 'erro' }))
  } finally { await page.close() }
} finally { await context.close(); await browser.close() }
