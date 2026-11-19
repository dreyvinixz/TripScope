#!/usr/bin/env node
// Executa a pesquisa diretamente no servidor Ubuntu, sem manter Vite ou navegador aberto.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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

async function searchDate(handleOneWay, config, date) {
  const request = new Request('http://localhost/api/flights-one-way', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ origin: config.origin, destination: config.destination, date }),
  });
  const response = await handleOneWay(request);
  if (!response.ok) throw new Error('Pesquisa retornou HTTP ' + response.status);
  const result = await response.json();
  if (!result || result.date !== date || !Array.isArray(result.offers) ||
      !['success', 'empty', 'error'].includes(result.status)) throw new Error('Resposta de pesquisa inválida.');
  return result;
}

async function main() {
  const options = optionsFrom(process.argv.slice(2));
  const raw = JSON.parse(await readFile(resolve(options.config), 'utf8'));
  const config = validateMonitorConfig(raw);
  const dates = datesForRun(config, todayInSaoPaulo());
  if (dates.length === 0) {
    console.log('Monitoramento expirado: o intervalo termina antes de hoje. Nenhuma mensagem enviada.');
    return;
  }
  if (Number(process.versions.node.split('.')[0]) < 24 && !options.sample) {
    throw new Error('Instale Node.js 24 ou superior para importar os coletores TypeScript.');
  }
  console.log(`TripScope: ${config.origin} -> ${config.destination}; ${dates.length} datas; modo ${options.sample ? 'simulação' : options.dryRun ? 'consulta sem envio' : 'WhatsApp'}.`);
  const handleOneWay = options.sample ? null : (await import('../server/flights/handleOneWay.ts')).handleOneWay;
  const results = [];
  for (const [index, date] of dates.entries()) {
    let result;
    try {
      result = options.sample ? sampleResult(config, date, index) : await searchDate(handleOneWay, config, date);
    } catch (error) {
      result = { date, status: 'error', sources: [], offers: [] };
      console.error(`Data ${date}: falha na consulta (${error instanceof Error ? error.name : 'erro'}).`);
    }
    results.push(result);
    console.log(`[${index + 1}/${dates.length}] ${date}: ${result.status}; ${result.offers.length} ofertas.`);
  }
  const report = makeReport(config, dates, results);
  if (options.dryRun) {
    console.log('\n' + (options.sample ? '[SIMULAÇÃO — VALORES FICTÍCIOS]\n' : '[SEM ENVIO]\n') + formatWhatsappText(report));
    return;
  }
  await sendWhatsAppReport(report);
  console.log(`WhatsApp Cloud API aceitou o relatório: ${report.top.length} ofertas, ${results.length} datas. Entrega não confirmada.`);
}

main().catch(error => {
  // Não registrar token, número de destino ou conteúdo sensível dos erros da API.
  console.error('Monitor não executado:', error instanceof Error ? error.message : 'erro desconhecido');
  process.exitCode = 1;
});
