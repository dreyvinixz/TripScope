#!/usr/bin/env node
// Executa a pesquisa diretamente no servidor Ubuntu, sem manter Vite ou navegador aberto.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateMonitorConfig, datesForRun, makeReport, formatWhatsappText, todayInSaoPaulo } from '../server/monitor/digest.js';
import { sendWhatsAppReport } from '../server/monitor/whatsapp.js';

function optionsFrom(argv) {
  const options = { config: 'config/flight-monitor.json', dryRun: false, sample: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--config' && argv[i + 1]) options.config = argv[++i];
    else if (argv[i] === '--dry-run') options.dryRun = true;
    else if (argv[i] === '--sample') { options.sample = true; options.dryRun = true; }
    else if (argv[i] === '--help') {
      console.log('Uso: node scripts/run-flight-monitor.js [--config caminho.json] [--dry-run] [--sample]');
      process.exit(0);
    } else throw new Error('Argumento inválido: ' + argv[i]);
  }
  return options;
}

function sampleResult(config, date, index) {
  return {
    date, status: 'success', sources: [{ name: 'Exemplo', status: 'success' }],
    offers: [{
      origin: config.origin, destination: config.destination, date, source: 'Exemplo',
      seller: 'Demonstração', airline: 'Companhia fictícia', priceCents: 99000 + index * 1590,
      bookingUrl: 'https://example.com/voos?data=' + date,
    }],
  };
}

async function searchDate(handleOneWay, config, date, browser) {
  const request = new Request('http://localhost/api/flights-one-way', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ origin: config.origin, destination: config.destination, date }),
  });
  const response = await handleOneWay(request, browser);
  if (!response.ok) throw new Error('Pesquisa retornou HTTP ' + response.status);
  const result = await response.json();
  if (!result || result.date !== date || !Array.isArray(result.offers) ||
      !['success', 'empty', 'error'].includes(result.status)) throw new Error('Resposta de pesquisa inválida.');
  return result;
}

async function searchOneDate(date, index, dates, options, config, flights, browser) {
  let result;
  try {
    if (!options.sample && !browser) throw new Error('Navegador indisponível.');
    result = options.sample ? sampleResult(config, date, index) : await searchDate(flights.handleOneWay, config, date, browser);
  } catch (error) {
    result = { date, status: 'error', sources: [], offers: [] };
    console.error(`Data ${date}: falha na consulta (${error instanceof Error ? error.name : 'erro'}).`);
  }
  console.log(`[${index + 1}/${dates.length}] ${date}: ${result.status}; ${result.offers.length} ofertas.`);
  return result;
}

async function main() {
  const options = optionsFrom(process.argv.slice(2));
  const raw = JSON.parse(await readFile(resolve(options.config), 'utf8'));
  const config = validateMonitorConfig(raw);
  const dates = datesForRun(config, todayInSaoPaulo());
  if (dates.length === 0) {
    console.log('Monitoramento expirado: o intervalo termina antes de hoje. Nenhuma mensagem enviada.');
    return 'expired';
  }
  if (Number(process.versions.node.split('.')[0]) < 24 && !options.sample) {
    throw new Error('Instale Node.js 24 ou superior para importar os coletores TypeScript.');
  }
  console.log(`TripScope: ${config.origin} -> ${config.destination}; ${dates.length} datas; modo ${options.sample ? 'simulação' : options.dryRun ? 'consulta sem envio' : 'WhatsApp'}.`);
  const flights = options.sample ? null : await import('../server/flights/handleOneWay.ts');
  const browser = flights ? await flights.createFlightBrowser().catch(() => {
    console.error('Navegador indisponível; as datas serão marcadas como falha.');
    return null;
  }) : null;
  const results = [];
  try {
    for (let index = 0; index < dates.length; index += 2) {
      const batch = dates.slice(index, index + 2);
      results.push(...await Promise.all(batch.map((date, offset) =>
        searchOneDate(date, index + offset, dates, options, config, flights, browser))));
    }
  } finally { await browser?.close(); }
  const report = makeReport(config, dates, results);
  if (options.dryRun || !process.env.WHATSAPP_TOKEN) {
    console.log('\n' + (options.sample ? '[SIMULAÇÃO — VALORES FICTÍCIOS]\n' : '[SEM ENVIO]\n') + formatWhatsappText(report));
    return report.failedDates ? 'partial' : report.top.length ? 'success' : 'empty';
  }
  await sendWhatsAppReport(report);
  console.log(`WhatsApp Cloud API aceitou o relatório: ${report.top.length} ofertas, ${results.length} datas. Entrega não confirmada.`);
  return report.failedDates ? 'partial' : report.top.length ? 'success' : 'empty';
}

async function mainWithStatus() {
  let status = 'error';
  try { status = await main(); } catch (error) {
    status = 'error';
    console.error('Monitor não executado:', error instanceof Error ? error.message : 'erro desconhecido');
    process.exitCode = 1;
  } finally {
    try {
      await mkdir('config', { recursive: true, mode: 0o700 });
      const target = resolve('config/flight-monitor-status.json');
      const temp = `${target}.${process.pid}.tmp`;
      await writeFile(temp, JSON.stringify({ completedAt: new Date().toISOString(), status }), { mode: 0o600 });
      await rename(temp, target);
    } catch { console.error('Não foi possível registrar a última execução.'); process.exitCode = 1; }
  }
}

if (process.platform === 'linux' && process.env.TRIPSCOPE_MONITOR_LOCKED !== '1') {
  await mkdir('config', { recursive: true, mode: 0o700 });
  const child = spawnSync('flock', ['-n', '-E', '200', resolve('config/flight-monitor.lock'), process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, TRIPSCOPE_MONITOR_LOCKED: '1' },
  });
  if (child.error) console.error('Não foi possível iniciar o bloqueio do monitor.');
  else if (child.status === 200) console.error('Monitor já está em execução.');
  process.exitCode = child.status ?? 1;
} else await mainWithStatus();
