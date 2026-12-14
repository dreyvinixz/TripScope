import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  validateMonitorConfig, datesForRun, todayInSaoPaulo, topTenOffers, makeReport,
  formatFlightReport,
} from '../../server/monitor/digest.js';
import { buildDiscordRequest, sendDiscordReport } from '../../server/monitor/discord.js';

const raw = { origin: 'poa', destination: 'mab', startDate: '2026-12-01', endDate: '2026-12-03' };
const config = validateMonitorConfig(raw);
const offer = (date, price, source = 'OurTrip', extra = {}) => ({
  date, origin: 'POA', destination: 'MAB', priceCents: price, airline: 'LATAM', source,
  bookingUrl: 'https://ourtrip.com.br/busca?date=' + date, ...extra,
});

test('valida configuração, IATA, datas e máximo de 31 dias', () => {
  assert.equal(config.origin, 'POA');
  assert.throws(() => validateMonitorConfig({ ...raw, destination: 'POA' }), /distintos/);
  assert.throws(() => validateMonitorConfig({ ...raw, startDate: '2026-02-30' }), /inválida/);
  assert.throws(() => validateMonitorConfig({ ...raw, endDate: '2027-02-01' }), /31 dias/);
  assert.equal(validateMonitorConfig({ ...raw, maxPriceBRL: 1050.25 }).maxPriceCents, 105025);
  assert.throws(() => validateMonitorConfig({ ...raw, maxPriceBRL: -1 }), /positivo/);
});

test('consulta somente datas futuras do intervalo e respeita fuso Brasília', () => {
  assert.deepEqual(datesForRun(config, '2026-12-02'), ['2026-12-02', '2026-12-03']);
  assert.deepEqual(datesForRun(config, '2026-12-04'), []);
  assert.equal(todayInSaoPaulo(new Date('2026-11-20T01:30:00Z')), '2026-11-19');
});

test('ordena top 10, remove duplicatas e rejeita rotas, links e preços inválidos', () => {
  const input = [
    { date: '2026-12-01', offers: [offer('2026-12-01', 110000), offer('2026-12-01', 110000),
      offer('2026-12-01', 70000, 'Google Flights', { bookingUrl: 'javascript:alert(1)' })] },
    { date: '2026-12-02', offers: [offer('2026-12-02', 98000), offer('2026-12-02', 92000, 'Volar'),
      offer('2026-12-02', 50000, 'OurTrip', { destination: 'GRU' })] },
    { date: '2026-12-03', offers: [offer('2026-12-03', 100000), offer('2026-12-03', 120000),
      offer('2026-12-03', 101000, 'Zupper')] },
  ];
  input[2].offers.push(...Array.from({ length: 8 }, (_, index) => offer('2026-12-03', 102000 + index * 1000, `Fonte ${index}`)));
  assert.deepEqual(topTenOffers(input, config).map(o => o.priceCents), [92000, 98000, 100000, 101000,
    102000, 103000, 104000, 105000, 106000, 107000]);
  const filtered = validateMonitorConfig({ ...raw, maxPriceBRL: 1000 });
  assert.deepEqual(topTenOffers(input, filtered).map(o => o.priceCents), [92000, 98000, 100000]);
});

test('relatório local exibe links e sinaliza cobertura parcial', () => {
  const dates = datesForRun(config, '2026-12-01');
  const results = [{ date: dates[0], status: 'success', offers: [offer(dates[0], 89990)] },
    { date: dates[1], status: 'error', offers: [] }];
  const report = makeReport(config, dates, results, new Date('2026-11-19T16:00:00Z'));
  const message = formatFlightReport(report);
  assert.match(message, /Top 10 menores preços observados/);
  assert.match(message, /R\$\s*899,90/);
  assert.match(message, /https:\/\/ourtrip.com.br/);
  assert.match(message, /2\/3/);
  assert.match(message, /cobertura parcial/i);
});

const env = { DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/123456789012345678/test-webhook-secret' };

test('monta embed de Discord com Top 10, links clicáveis e menções desativadas', async () => {
  const dates = datesForRun(config, '2026-12-01');
  const report = makeReport(config, dates, [{ date: dates[0], status: 'success', offers: [
    ...Array.from({ length: 12 }, (_, index) => offer(dates[0], 89990 + index * 1000, `Fonte ${index}`)),
  ] }], new Date('2026-11-19T16:00:00Z'));
  const { url, init } = buildDiscordRequest(report, env);
  assert.equal(url, `${env.DISCORD_WEBHOOK_URL}?wait=true`);
  const payload = JSON.parse(init.body);
  assert.match(payload.embeds[0].title, /Top 10/);
  assert.equal(payload.embeds[0].fields.length, 10);
  assert.match(payload.embeds[0].fields[0].value, /\[Ver passagem \/ vendedor\]\(https:\/\/ourtrip.com.br/);
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  let called = false;
  await sendDiscordReport(report, { env, fetchImpl: async (_url, request) => {
    called = true; assert.equal(request.method, 'POST'); return { ok: true };
  } });
  assert.equal(called, true);
  await assert.rejects(() => sendDiscordReport(report, {
    env, fetchImpl: async () => ({ ok: false, status: 403 }),
  }), /Discord retornou HTTP 403/);
  assert.throws(() => buildDiscordRequest(report, { DISCORD_WEBHOOK_URL: 'https://example.com/hook' }), /webhook válido/);
  assert.throws(() => buildDiscordRequest(report, {}), /webhook válido/);
});

test('Discord envia um aviso com embed quando nenhuma oferta foi validada', () => {
  const report = makeReport(config, datesForRun(config, '2026-12-01'), []);
  const { init } = buildDiscordRequest(report, env);
  assert.match(JSON.parse(init.body).embeds[0].fields[0].name, /Nenhuma oferta validada/);
});

test('timer mantém agendamento horário persistente', async () => {
  const timer = await readFile(new URL('../../deploy/systemd/tripscope-flight-monitor.timer', import.meta.url), 'utf8');
  const service = await readFile(new URL('../../deploy/systemd/tripscope-flight-monitor.service', import.meta.url), 'utf8');
  assert.match(timer, /^OnCalendar=hourly$/m);
  assert.match(timer, /^Persistent=true$/m);
  assert.match(timer, /^Unit=tripscope-flight-monitor\.service$/m);
  assert.match(service, /^TimeoutStartSec=2h$/m);
});
