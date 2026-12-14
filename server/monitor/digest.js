// Núcleo puro do monitor: sem acesso a rede, navegador ou credenciais.
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const IATA = /^[A-Z]{3}$/;
const DAY_MS = 86_400_000;

function utcDay(iso) {
  if (typeof iso !== 'string' || !DATE.test(iso)) throw new Error('Data deve estar em AAAA-MM-DD.');
  const millis = Date.parse(iso + 'T00:00:00Z');
  if (!Number.isFinite(millis) || new Date(millis).toISOString().slice(0, 10) !== iso) {
    throw new Error('Data de calendário inválida: ' + iso);
  }
  return millis;
}

export function validateMonitorConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Configuração inválida.');
  const origin = typeof raw.origin === 'string' ? raw.origin.trim().toUpperCase() : '';
  const destination = typeof raw.destination === 'string' ? raw.destination.trim().toUpperCase() : '';
  if (!IATA.test(origin) || !IATA.test(destination) || origin === destination) {
    throw new Error('Informe aeroportos IATA distintos, como POA e MAB.');
  }
  const startDate = raw.startDate;
  const endDate = raw.endDate;
  const start = utcDay(startDate);
  const end = utcDay(endDate);
  const days = (end - start) / DAY_MS + 1;
  if (days < 1 || days > 31) throw new Error('O intervalo deve conter de 1 a 31 dias.');
  let maxPriceCents = null;
  if (raw.maxPriceBRL !== undefined && raw.maxPriceBRL !== null) {
    if (typeof raw.maxPriceBRL !== 'number' || !Number.isFinite(raw.maxPriceBRL) || raw.maxPriceBRL <= 0) {
      throw new Error('O preço máximo precisa ser um número positivo em reais.');
    }
    maxPriceCents = Math.round(raw.maxPriceBRL * 100);
    if (!Number.isSafeInteger(maxPriceCents)) throw new Error('Preço máximo fora do limite.');
  }
  return { origin, destination, startDate, endDate, maxPriceCents };
}

export function todayInSaoPaulo(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(part => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function datesForRun(config, today) {
  utcDay(today);
  const first = config.startDate > today ? config.startDate : today;
  if (first > config.endDate) return [];
  const result = [];
  for (let t = utcDay(first); t <= utcDay(config.endDate); t += DAY_MS) {
    result.push(new Date(t).toISOString().slice(0, 10));
  }
  return result;
}

function safeOffer(offer, config) {
  if (!offer || typeof offer !== 'object' || offer.origin !== config.origin ||
      offer.destination !== config.destination || typeof offer.date !== 'string' ||
      offer.date < config.startDate || offer.date > config.endDate ||
      !Number.isSafeInteger(offer.priceCents) || offer.priceCents <= 0 ||
      (config.maxPriceCents !== null && offer.priceCents > config.maxPriceCents) ||
      typeof offer.source !== 'string' || !offer.source.trim() ||
      typeof offer.airline !== 'string' || !offer.airline.trim()) return false;
  try {
    const url = new URL(offer.bookingUrl);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function topTenOffers(results, config) {
  const seen = new Set();
  const offers = [];
  for (const result of results) {
    if (!result || !Array.isArray(result.offers)) continue;
    for (const offer of result.offers) {
      if (!safeOffer(offer, config) || offer.date !== result.date) continue;
      const key = JSON.stringify([offer.source, offer.seller ?? '', offer.date, offer.airline, offer.priceCents, offer.bookingUrl]);
      if (seen.has(key)) continue;
      seen.add(key);
      offers.push(offer);
    }
  }
  offers.sort((a, b) => a.priceCents - b.priceCents || a.date.localeCompare(b.date) ||
    a.source.localeCompare(b.source) || a.bookingUrl.localeCompare(b.bookingUrl));
  return offers.slice(0, 10);
}

const brl = cents => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const day = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const when = now => new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hour12: false,
}).format(now);

export function makeReport(config, dates, results, now = new Date()) {
  return {
    config, dates, results, top: topTenOffers(results, config), generatedAt: now,
    failedDates: results.filter(result => result.status === 'error').length,
  };
}

export function formatFlightReport(report) {
  const { config, top, dates, results, failedDates } = report;
  const lines = [
    'TripScope | Top 10 menores preços observados',
    `${config.origin} → ${config.destination} | somente ida`,
    `Período: ${day(config.startDate)} a ${day(config.endDate)}`,
    `Consulta: ${when(report.generatedAt)} (Brasília)`,
    `Datas processadas: ${results.length}/${dates.length}${failedDates ? ` | falhas: ${failedDates}` : ''}`,
    '',
  ];
  if (top.length === 0) lines.push('Nenhuma oferta validada nesta consulta.');
  for (const [index, offer] of top.entries()) {
    lines.push(`${index + 1}) ${day(offer.date)} | ${brl(offer.priceCents)} | ${offer.airline}`);
    lines.push(`Fonte: ${offer.source}${offer.seller ? ' / ' + offer.seller : ''}`);
    lines.push(`${offer.source === 'Voopter' ? 'Preço observado no comparador; refazer busca' : 'Link da busca'}: ${offer.bookingUrl}`, '');
  }
  lines.push('Cobertura parcial. Preços podem mudar. Para ofertas Voopter, o valor foi observado no comparador e o link refaz a busca; ele pode não exibir a mesma tarifa.');
  return lines.join('\n');
}
