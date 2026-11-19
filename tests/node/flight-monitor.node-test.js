import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  validateMonitorConfig, datesForRun, todayInSaoPaulo, topFiveOffers, makeReport,
  formatWhatsappText, templateBodyParameters,
} from '../../server/monitor/digest.js';
import { buildWhatsAppRequest, sendWhatsAppReport } from '../../server/monitor/whatsapp.js';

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

test('ordena top 5, remove duplicatas e rejeita rotas, links e preços inválidos', () => {
  const input = [
    { date: '2026-12-01', offers: [offer('2026-12-01', 110000), offer('2026-12-01', 110000),
      offer('2026-12-01', 70000, 'Google Flights', { bookingUrl: 'javascript:alert(1)' })] },
    { date: '2026-12-02', offers: [offer('2026-12-02', 98000), offer('2026-12-02', 92000, 'Volar'),
      offer('2026-12-02', 50000, 'OurTrip', { destination: 'GRU' })] },
    { date: '2026-12-03', offers: [offer('2026-12-03', 100000), offer('2026-12-03', 120000),
      offer('2026-12-03', 101000, 'Zupper')] },
  ];
  assert.deepEqual(topFiveOffers(input, config).map(o => o.priceCents), [92000, 98000, 100000, 101000, 110000]);
  const filtered = validateMonitorConfig({ ...raw, maxPriceBRL: 1000 });
  assert.deepEqual(topFiveOffers(input, filtered).map(o => o.priceCents), [92000, 98000, 100000]);
});

test('mensagem e template exibem links, cinco posições e status parcial', () => {
  const dates = datesForRun(config, '2026-12-01');
  const results = [{ date: dates[0], status: 'success', offers: [offer(dates[0], 89990)] },
    { date: dates[1], status: 'error', offers: [] }];
  const report = makeReport(config, dates, results, new Date('2026-11-19T16:00:00Z'));
  const message = formatWhatsappText(report);
  assert.match(message, /R\$\s*899,90/);
  assert.match(message, /https:\/\/ourtrip.com.br/);
  assert.match(message, /2\/3/);
  assert.match(message, /cobertura parcial/i);
  const slots = templateBodyParameters(report);
  assert.equal(slots.length, 8);
  assert.match(slots[2], /https:\/\/ourtrip.com.br/);
  assert.equal(slots[3], '—');
});

const env = {
  WHATSAPP_TOKEN: 'test-token', WHATSAPP_PHONE_NUMBER_ID: '12345678',
  WHATSAPP_TO: '5511999999999', WHATSAPP_TEMPLATE_NAME: 'tripscope_top5',
  WHATSAPP_TEMPLATE_LANGUAGE: 'pt_BR',
};

test('monta requisição Cloud API sem expor token no corpo e sem enviar em teste', async () => {
  const dates = datesForRun(config, '2026-12-01');
  const report = makeReport(config, dates, []);
  const { url, init } = buildWhatsAppRequest(report, env);
  assert.equal(url, 'https://graph.facebook.com/v27.0/12345678/messages');
  const payload = JSON.parse(init.body);
  assert.equal(payload.type, 'template');
  assert.equal(payload.template.components[0].parameters.length, 8);
  assert.equal(JSON.stringify(payload).includes('test-token'), false);
  let called = false;
  await sendWhatsAppReport(report, { env, fetchImpl: async () => { called = true; return { ok: true }; } });
  assert.equal(called, true);
  await assert.rejects(() => sendWhatsAppReport(report, {
    env, fetchImpl: async () => ({ ok: false, status: 403 }),
  }), /HTTP 403/);
  assert.throws(() => buildWhatsAppRequest(report, { ...env, WHATSAPP_TO: '+XX' }), /número WhatsApp/);
});

test('modo texto é explícito e não o padrão do monitor horário', () => {
  const report = makeReport(config, datesForRun(config, '2026-12-01'), []);
  const { init } = buildWhatsAppRequest(report, { ...env, WHATSAPP_MODE: 'text' });
  assert.equal(JSON.parse(init.body).type, 'text');
  assert.match(JSON.parse(init.body).text.body, /Nenhuma oferta/);
  assert.match(templateBodyParameters(report)[2], /Nenhuma oferta validada/);
});

test('timer mantém agendamento horário persistente', async () => {
  const timer = await readFile(new URL('../../deploy/systemd/tripscope-flight-monitor.timer', import.meta.url), 'utf8');
  const service = await readFile(new URL('../../deploy/systemd/tripscope-flight-monitor.service', import.meta.url), 'utf8');
  assert.match(timer, /^OnCalendar=hourly$/m);
  assert.match(timer, /^Persistent=true$/m);
  assert.match(timer, /^Unit=tripscope-flight-monitor\.service$/m);
  assert.match(service, /^TimeoutStartSec=2h$/m);
});
