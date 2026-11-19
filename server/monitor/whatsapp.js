import { formatWhatsappText, templateBodyParameters } from './digest.js';

function cleanNumber(value) {
  const number = typeof value === 'string' ? value.replace(/^\+/, '') : '';
  if (!/^\d{8,15}$/.test(number)) throw new Error('Configure um número WhatsApp válido com DDI, sem espaços.');
  return number;
}

export function buildWhatsAppRequest(report, env = process.env) {
  const token = env.WHATSAPP_TOKEN;
  const senderId = env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !senderId || !/^\d+$/.test(senderId)) {
    throw new Error('Configure WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID no ambiente.');
  }
  const to = cleanNumber(env.WHATSAPP_TO);
  const version = env.WHATSAPP_GRAPH_VERSION || 'v27.0';
  if (!/^v\d+\.\d+$/.test(version)) throw new Error('WHATSAPP_GRAPH_VERSION inválida.');
  const mode = env.WHATSAPP_MODE || 'template';
  const body = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  if (mode === 'template') {
    const name = env.WHATSAPP_TEMPLATE_NAME;
    if (!name || !/^[a-z0-9_]+$/.test(name)) throw new Error('Informe WHATSAPP_TEMPLATE_NAME aprovado pela Meta.');
    const language = env.WHATSAPP_TEMPLATE_LANGUAGE || 'pt_BR';
    if (!/^[a-z]{2}(?:_[A-Z]{2})?$/.test(language)) throw new Error('Idioma do template inválido.');
    body.type = 'template';
    body.template = {
      name, language: { code: language },
      components: [{ type: 'body', parameters: templateBodyParameters(report).map(text => ({ type: 'text', text })) }],
    };
  } else if (mode === 'text') {
    // Somente dentro da janela de atendimento permitida pela Meta.
    body.type = 'text';
    body.text = { preview_url: false, body: formatWhatsappText(report) };
  } else {
    throw new Error('WHATSAPP_MODE deve ser template ou text.');
  }
  return {
    url: `https://graph.facebook.com/${version}/${senderId}/messages`,
    init: {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    },
  };
}

export async function sendWhatsAppReport(report, { env = process.env, fetchImpl = fetch } = {}) {
  const { url, init } = buildWhatsAppRequest(report, env);
  const response = await fetchImpl(url, init);
  if (!response.ok) {
    // A resposta da API pode conter metadados do destinatário; não registrar o corpo.
    throw new Error(`WhatsApp Cloud API retornou HTTP ${response.status}.`);
  }
  return true; // A API aceitou a requisição; entrega ao destinatário não é garantida.
}
