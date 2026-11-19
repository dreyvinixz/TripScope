import { useEffect, useRef, useState, type FormEvent } from 'react'
import { searchFlights } from '../../services/flightsService'
import type { FlightSearchResponse } from '../../types/flights'

function isoAfter(days: number): string {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function dateLabel(date: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`)).replace('.', '')
}

function priceLabel(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

const sourceStatus: Record<FlightSearchResponse['sources'][number]['status'], string> = {
  success: 'ofertas encontradas', empty: 'sem ofertas validadas', error: 'falha na consulta',
  blocked: 'acesso bloqueado', not_checked: 'não consultado',
}

export function FlightSearch() {
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [departure, setDeparture] = useState(() => isoAfter(30))
  const [inbound, setInbound] = useState(() => isoAfter(37))
  const [flexibilityDays, setFlexibilityDays] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<FlightSearchResponse | null>(null)
  const controller = useRef<AbortController | null>(null)

  useEffect(() => () => controller.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    controller.current?.abort()
    const nextController = new AbortController()
    controller.current = nextController
    setLoading(true); setError(''); setResult(null)
    try {
      const data = await searchFlights({ origin: origin.trim().toUpperCase(), destination: destination.trim().toUpperCase(),
        departure, inbound, flexibilityDays }, nextController.signal)
      setResult(data)
    } catch (reason) {
      if (!nextController.signal.aborted) setError(reason instanceof Error ? reason.message : 'Falha ao consultar as fontes.')
    } finally {
      if (!nextController.signal.aborted) setLoading(false)
    }
  }

  return <section className="flight-search-section" aria-labelledby="flight-search-title">
    <div className="flight-search-heading">
      <p className="eyebrow">PASSAGENS / BUSCA COMPARATIVA</p>
      <h2 id="flight-search-title">Compare voos entre datas.</h2>
      <p className="muted">Pesquise ida, volta e dias flexíveis. Informe os códigos IATA dos aeroportos, como GRU e REC.</p>
    </div>
    <form className="flight-search-form" onSubmit={event => { void submit(event) }}>
      <div className="flight-search-fields">
        <div><label htmlFor="flight-origin">Origem · IATA</label><input id="flight-origin" value={origin} onChange={event => setOrigin(event.target.value.toUpperCase())}
          placeholder="GRU" autoComplete="off" maxLength={3} pattern="[A-Za-z]{3}" title="Digite um código IATA de 3 letras" required /></div>
        <div><label htmlFor="flight-destination">Destino · IATA</label><input id="flight-destination" value={destination} onChange={event => setDestination(event.target.value.toUpperCase())}
          placeholder="REC" autoComplete="off" maxLength={3} pattern="[A-Za-z]{3}" title="Digite um código IATA de 3 letras" required /></div>
        <div><label htmlFor="flight-departure">Ida</label><input id="flight-departure" type="date" min={isoAfter(0)} value={departure}
          onChange={event => setDeparture(event.target.value)} required /></div>
        <div><label htmlFor="flight-inbound">Volta</label><input id="flight-inbound" type="date" min={departure} value={inbound}
          onChange={event => setInbound(event.target.value)} required /></div>
        <div><label htmlFor="flight-flexibility">Flexibilidade</label><select id="flight-flexibility" value={flexibilityDays}
          onChange={event => setFlexibilityDays(Number(event.target.value))}>
          <option value={0}>Datas exatas</option><option value={1}>± 1 dia</option><option value={2}>± 2 dias</option><option value={3}>± 3 dias</option>
        </select></div>
      </div>
      <button className="button primary" type="submit" disabled={loading}>{loading ? 'Consultando sites…' : 'Buscar passagens'}</button>
      <p className="flight-search-caption">A busca abre consultas nos vendedores e verifica ofertas carregadas. Não faz reserva nem compra.</p>
    </form>

    {loading && <p className="flight-search-loading" role="status" aria-live="polite">Consultando vendedores e conferindo datas, tarifas e taxas. Essa busca pode levar até um minuto.</p>}
    {error && <p className="error-message" role="alert">{error}</p>}
    {result && <div className="flight-results" aria-live="polite">
      <div className="flight-results-heading"><div><p className="eyebrow">RESULTADOS OBSERVADOS</p><h3>{result.request.origin} → {result.request.destination}</h3></div>
        <span className="badge">Cobertura parcial</span></div>
      <p className="flight-results-note">{result.note} Cada site pode usar uma forma de pagamento diferente; compare as condições antes de comprar.</p>
      {result.offers.length ? <ul className="flight-offer-list">{[...result.offers].sort((a, b) => a.priceCents - b.priceCents).map(offer =>
        <li className="flight-offer" key={offer.id}>
          <div className="flight-offer-main"><span className="flight-offer-source">{offer.sourceName}</span><strong>{priceLabel(offer.priceCents)}</strong></div>
          <p>{offer.airline}</p>
          <p>{dateLabel(offer.departure)} — {dateLabel(offer.inbound)}</p>
          <p>{offer.paymentMethod} · {offer.taxesIncluded ? 'taxas incluídas no resumo verificado' : 'taxas não confirmadas'}</p>
          <a className="button secondary" href={offer.bookingUrl} target="_blank" rel="noreferrer">Ver oferta no site <span aria-hidden="true">↗</span></a>
        </li>)}</ul> : <p className="flight-no-offers">Nenhuma oferta foi validada. Veja o estado de cada fonte abaixo.</p>}
      <section className="flight-sources" aria-labelledby="flight-sources-title">
        <h4 id="flight-sources-title">Fontes consultadas</h4>
        <ul>{result.sources.map(source => <li key={source.id}>
          <span className={`flight-source-dot status-${source.status}`} aria-hidden="true" />
          <div><strong>{source.name}</strong><span>{sourceStatus[source.status]}{source.requestedDates > 0 && ` · ${source.checkedDates}/${source.requestedDates} datas`}</span><small>{source.message}</small></div>
        </li>)}</ul>
      </section>
    </div>}
  </section>
}
