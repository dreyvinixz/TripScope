import { useEffect, useRef, useState, type FormEvent } from 'react'
import { oneWayDates } from '../../../server/flights/oneWayRange'
import { searchOneWayDate } from '../../services/oneWayFlightsService'
import type { OneWayResponse } from '../../types/oneWayFlights'
import { isPriceInRange, parsePriceRange, type PriceRange } from '../../utils/priceRange'
import { z } from 'zod'

const today = () => new Date().toISOString().slice(0, 10)
const defaultDeparture = () => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
const label = (date: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`))
const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
const monitorStatusSchema = z.object({
  enabled: z.boolean(),
  running: z.boolean(),
  lastRun: z.object({ completedAt: z.iso.datetime().optional(), status: z.string().optional() }).passthrough().nullable(),
})

export function OneWaySearch() {
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [start, setStart] = useState(defaultDeparture)
  const [end, setEnd] = useState(defaultDeparture)
  const [minimumPrice, setMinimumPrice] = useState('')
  const [maximumPrice, setMaximumPrice] = useState('')
  const [priceRange, setPriceRange] = useState<PriceRange>({ minimumCents: null, maximumCents: null })
  const [results, setResults] = useState<OneWayResponse[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const [error, setError] = useState('')
  const [monitorMessage, setMonitorMessage] = useState('')
  const [monitorStatus, setMonitorStatus] = useState<{ enabled: boolean; running: boolean; lastRun: { completedAt?: string; status?: string } | null } | null>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  async function refreshMonitor() {
    try {
      const response = await fetch('/api/flight-monitor')
      if (response.ok) {
        const parsed = monitorStatusSchema.safeParse(await response.json() as unknown)
        if (parsed.success) setMonitorStatus(parsed.data)
      }
    } catch { /* Monitor disponível apenas no servidor local. */ }
  }
  useEffect(() => {
    let active = true
    const load = () => { void fetch('/api/flight-monitor').then(async response => {
      if (response.ok) {
        const parsed = monitorStatusSchema.safeParse(await response.json() as unknown)
        if (active && parsed.success) setMonitorStatus(parsed.data)
      }
    }).catch(() => undefined) }
    load()
    const timer = window.setInterval(load, 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])

  async function monitorAction(action: 'activate' | 'run' | 'stop') {
    try {
      if (action === 'activate') oneWayDates(start, end, today())
      const response = await fetch('/api/flight-monitor', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, config: { origin, destination, startDate: start, endDate: end } }) })
      const body = await response.json() as { error?: string }
      if (!response.ok) throw new Error(body.error ?? 'Não foi possível controlar o monitor.')
      setMonitorMessage(action === 'activate' ? 'Monitoramento ativado.' : action === 'run' ? 'Execução solicitada.' : 'Monitoramento parado.')
      await refreshMonitor()
    } catch (reason) { setMonitorMessage(reason instanceof Error ? reason.message : 'Monitor indisponível.') }
  }

  function applyPriceFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      setPriceRange(parsePriceRange(minimumPrice, maximumPrice))
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Faixa de preço inválida.')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    let dates: string[]
    try { dates = oneWayDates(start, end, today()) } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Intervalo inválido.')
      return
    }
    if (origin.trim().toUpperCase() === destination.trim().toUpperCase()) { setError('Origem e destino devem ser diferentes.'); return }
    controller.current?.abort()
    const next = new AbortController()
    controller.current = next
    setError(''); setResults([]); setTotal(dates.length); setCancelled(false); setLoading(true)
    let cursor = 0
    async function worker() {
      while (cursor < dates.length && !next.signal.aborted) {
        const date = dates[cursor++]
        let result: OneWayResponse
        try { result = await searchOneWayDate(origin, destination, date, next.signal) }
        catch (reason) { result = { date, status: 'error', message: reason instanceof Error ? reason.message : 'Não foi possível acessar o servidor de pesquisa.', offers: [], sources: [] } }
        if (!next.signal.aborted) setResults(current => [...current, result])
      }
    }
    await Promise.all([worker(), worker()])
    if (!next.signal.aborted) setLoading(false)
  }

  const allOffers = results.flatMap(result => result.offers).sort((a, b) => a.priceCents - b.priceCents)
  const offers = allOffers.filter(offer => isPriceInRange(offer.priceCents, priceRange))
  const hasPriceFilter = priceRange.minimumCents !== null || priceRange.maximumCents !== null
  return <section className="flight-search-section no-print" aria-labelledby="one-way-title">
    <div className="flight-search-heading"><p className="eyebrow">PASSAGENS / SOMENTE IDA</p>
      <h2 id="one-way-title">Encontre a melhor data para viajar.</h2>
      <p className="muted">Escolha o primeiro e o último dia de embarque. Pesquisaremos cada data do intervalo.</p></div>
    <form className="flight-search-form" onSubmit={event => { void submit(event) }}>
      <div className="flight-search-fields">
        <div><label htmlFor="one-way-origin">Origem · IATA</label><input id="one-way-origin" value={origin} onChange={event => setOrigin(event.target.value.toUpperCase())} placeholder="POA" pattern="[A-Za-z]{3}" maxLength={3} required /></div>
        <div><label htmlFor="one-way-destination">Destino · IATA</label><input id="one-way-destination" value={destination} onChange={event => setDestination(event.target.value.toUpperCase())} placeholder="MAB" pattern="[A-Za-z]{3}" maxLength={3} required /></div>
        <div><label htmlFor="one-way-start">Embarque a partir de</label><input id="one-way-start" type="date" min={today()} value={start} onChange={event => { setStart(event.target.value); setError('') }} required /></div>
        <div><label htmlFor="one-way-end">Até</label><input id="one-way-end" type="date" min={start} value={end} onChange={event => { setEnd(event.target.value); setError('') }} required /></div>
      </div>
      <button className="button primary" type="submit" disabled={loading}>{loading ? 'Pesquisando…' : 'Buscar passagens de ida'}</button>
      {loading && <button type="button" className="button secondary" onClick={() => { controller.current?.abort(); setCancelled(true); setLoading(false) }}>Cancelar</button>}
      <p className="flight-search-caption">Você pode buscar de 1 até 31 dias por vez (31 é o máximo), incluindo as duas datas · 1 adulto · classe econômica</p>
    </form>
    <div className="flight-monitor" aria-label="Monitoramento automático">
      <button type="button" className="button secondary" onClick={() => { void monitorAction('activate') }}>Ativar monitoramento</button>{' '}
      <button type="button" className="button secondary" onClick={() => { void monitorAction('run') }}>Executar agora</button>{' '}
      <button type="button" className="button secondary" onClick={() => { void monitorAction('stop') }}>Parar monitoramento</button>
      <p className="flight-search-caption">{monitorStatus ? `${monitorStatus.enabled ? 'Agendamento ativo' : 'Agendamento inativo'}${monitorStatus.running ? ' · pesquisa em andamento' : ''} · Última execução: ${monitorStatus.lastRun?.completedAt ? new Date(monitorStatus.lastRun.completedAt).toLocaleString('pt-BR') : 'nenhuma registrada'}` : 'Monitor disponível no servidor local Ubuntu.'}</p>
      {monitorMessage && <p role="status">{monitorMessage}</p>}
    </div>
    {error && <p role="alert" className="error-message">{error}</p>}
    {total > 0 && <div className="flight-results" aria-live="polite">
      <h3>{loading ? 'Pesquisa em andamento' : cancelled ? 'Pesquisa cancelada' : 'Resultados encontrados'}{!loading && hasPriceFilter && ` · ${money(priceRange.minimumCents ?? 0)} a ${priceRange.maximumCents === null ? 'sem limite máximo' : money(priceRange.maximumCents)}`}</h3>
      <p className="flight-results-note">{offers.length} de {allOffers.length} ofertas dentro da faixa de preço · {results.length} de {total} dias processados{cancelled ? ' · intervalo incompleto' : ''} · Decolar, GOL, Google Flights, Zupper, Voopter, Volar, MaxMilhas, 123milhas e OurTrip. Google Flights e Voopter comparam parceiros; o Voopter abre resultados exatos e o Volar leva ao vendedor selecionado. O preço da Decolar pode incluir cupom e está sujeito às condições exibidas no site. MaxMilhas e 123milhas mostram valores no Pix; Zupper mostra o total com taxas no cartão; confira taxas e disponibilidade no vendedor antes de pagar. Preços e disponibilidade podem mudar.</p>
      <form className="flight-price-filter" onSubmit={applyPriceFilter} aria-label="Filtro de preço dos resultados">
        <div><label htmlFor="one-way-min-price">Preço mínimo (R$)</label><input id="one-way-min-price" type="text" inputMode="decimal" value={minimumPrice} onChange={event => { setMinimumPrice(event.target.value); setError('') }} placeholder="Sem mínimo" /></div>
        <div><label htmlFor="one-way-max-price">Preço máximo (R$)</label><input id="one-way-max-price" type="text" inputMode="decimal" value={maximumPrice} onChange={event => { setMaximumPrice(event.target.value); setError('') }} placeholder="Sem máximo" /></div>
        <button className="button secondary" type="submit">Filtrar preços</button>
        <button className="button secondary" type="button" onClick={() => { setMinimumPrice(''); setMaximumPrice(''); setPriceRange({ minimumCents: null, maximumCents: null }); setError('') }}>Limpar filtro</button>
        <p className="flight-price-filter-hint">Informe valores em reais (ex.: 900,00). Deixe um campo vazio para não limitar aquele lado da faixa.</p>
      </form>
      {offers.length > 0 && <ul className="flight-offer-list">{offers.map(offer => <li className="flight-offer" key={`${offer.source}-${offer.date}-${offer.airline}-${offer.seller ?? ''}-${offer.priceCents}`}>
        <div className="flight-offer-main"><span className="flight-offer-source">{offer.source}</span><strong>{money(offer.priceCents)}</strong></div>
        <p>{label(offer.date)} · {offer.airline}{offer.seller ? ` · vendedor: ${offer.seller}` : ''}</p><p>{offer.origin} → {offer.destination} · somente ida</p>
        <a className="button secondary" href={offer.bookingUrl} target="_blank" rel="noreferrer">{offer.source === 'Voopter' ? 'Ver oferta no Voopter ↗' : offer.source === 'Volar' ? `Comprar em ${offer.seller} ↗` : 'Ver voos no site ↗'}</a>
      </li>)}</ul>}
      {!loading && !offers.length && <p className="flight-no-offers">{allOffers.length && hasPriceFilter ? 'Nenhuma oferta encontrada dentro da faixa de preço selecionada.' : 'Nenhuma oferta validada no período consultado.'}</p>}
      <details className="flight-sources"><summary>Estado de cada data</summary><ul>{[...results].sort((a, b) => a.date.localeCompare(b.date)).map(result =>
        <li key={result.date}><div><strong>{label(result.date)}</strong><small>{result.message}</small>{result.sources.map(source => <small key={source.name}>{source.name}: {source.status === 'success' ? 'oferta encontrada' : source.status === 'empty' ? 'sem oferta validada' : 'falha na consulta'}</small>)}</div></li>)}</ul></details>
      <p className="flight-results-note">Ainda não há preço direto validado nesta busca para {allOffers.some(offer => offer.source === 'Decolar') ? '' : 'Decolar, '}LATAM, Azul{allOffers.some(offer => offer.source === 'GOL') ? '' : ', GOL'}, Skyscanner e Fly Mundo. O Volar pode direcionar para Trip.com quando esse vendedor tiver a menor oferta. O Google Flights pode incluir ofertas de companhias e parceiros. Confira o vendedor e as condições no link antes de comprar.</p>
    </div>}
  </section>
}
