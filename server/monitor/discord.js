function validateWebhook(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Configure um webhook válido do Discord.'); }
  if (url.protocol !== 'https:' || !['discord.com', 'discordapp.com'].includes(url.hostname) ||
      !/^\/api\/webhooks\/\d+\/[\w.-]+\/?$/.test(url.pathname) || url.search || url.hash) {
    throw new Error('Configure um webhook válido do Discord.');
  }
  url.searchParams.set('wait', 'true');
  return url.toString();
}

const brl = cents => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const day = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export function buildDiscordRequest(report, env = process.env) {
  const webhook = validateWebhook(env.DISCORD_WEBHOOK_URL ?? '');
  const { config, dates, results, top, failedDates } = report;
  const embeds = [{
    title: 'TripScope | Top 10 passagens somente ida',
    description: [
      `**${config.origin} → ${config.destination}**`,
      `Período: ${day(config.startDate)} a ${day(config.endDate)}`,
      `Consulta: ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(report.generatedAt)} (Brasília)`,
      `Datas processadas: ${results.length}/${dates.length}${failedDates ? ` | falhas: ${failedDates}` : ''}`,
      'Cobertura parcial; preços e condições podem mudar. Ofertas Voopter são valores observados no comparador.',
    ].join('\n'),
    color: 0x248f78,
    fields: top.length ? top.map((offer, index) => ({
      name: `${index + 1}. ${day(offer.date)} — ${brl(offer.priceCents)}`,
      value: `${offer.airline} · ${offer.source}${offer.seller ? ` / ${offer.seller}` : ''}\n${offer.source === 'Voopter' ? 'Preço observado no comparador. ' : ''}[${offer.source === 'Voopter' ? 'Refazer busca no Voopter' : 'Abrir busca'}](${offer.bookingUrl})`,
      inline: false,
    })) : [{ name: 'Nenhuma oferta validada', value: 'Não foi possível validar ofertas nesta consulta.', inline: false }],
    footer: { text: 'Link de busca não garante a tarifa listada. Confirme o preço antes de comprar.' },
  }];
  const textSize = embeds.reduce((sum, embed) => sum + embed.title.length + embed.description.length +
    embed.fields.reduce((fieldSum, field) => fieldSum + field.name.length + field.value.length, 0) + embed.footer.text.length, 0);
  if (textSize > 6000 || embeds[0].fields.some(field => field.name.length > 256 || field.value.length > 1024)) {
    throw new Error('O resumo excede os limites de mensagem do Discord.');
  }
  return {
    url: webhook,
    init: {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ embeds, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(15_000),
    },
  };
}

export async function sendDiscordReport(report, { env = process.env, fetchImpl = fetch } = {}) {
  const { url, init } = buildDiscordRequest(report, env);
  const response = await fetchImpl(url, init);
  if (!response.ok) throw new Error(`Webhook do Discord retornou HTTP ${response.status}.`);
}
