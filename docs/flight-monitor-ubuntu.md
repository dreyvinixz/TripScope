# TripScope — monitor de passagens no Ubuntu (primeira etapa)

O monitor utiliza **os coletores existentes** em `server/flights/handleOneWay.ts`. Não precisa abrir o site nem iniciar Vite: uma execução consulta cada data do intervalo de ida e monta os **cinco menores preços observados**, por valor em reais, com fontes e links. A cobertura é parcial: links podem abrir a pesquisa no vendedor, sem garantir tarifa fixa.

Esta etapa é **CLI + agendador**, sem os botões de ativar/parar na interface web; esses podem ser adicionados depois.

## 1. Preparar o Ubuntu

Instale **Node.js 24** de fonte confiável e confirme que `/usr/bin/node -v` retorna 24.x (a unidade systemd usa esse caminho). No terminal do usuário que executará o monitor:

```bash
git clone https://github.com/dreyvinixz/TripScope.git ~/TripScope
cd ~/TripScope
git switch feat/ubuntu-hourly-flight-monitor-2026-11-19
npm ci
npx playwright install --with-deps chromium
cp config/flight-monitor.example.json config/flight-monitor.json
cp config/flight-monitor.env.example config/flight-monitor.env
chmod 600 config/flight-monitor.env
```

Altere `config/flight-monitor.json` com códigos IATA e datas inclusivas, no máximo 31 dias por configuração. `maxPriceBRL` pode ser `null` (sem limite). A cada execução, datas passadas são ignoradas. Quando o intervalo expira, o monitor sai sem enviar mensagem.

No Linux, o handler aceita `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` (caminho completo do executável instalado) e, sem essa variável, tenta `@sparticuz/chromium`. Se a busca reportar navegador indisponível, identifique o binário com `ls ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome` ou `ls ~/.cache/ms-playwright/chromium-*/chrome-linux/chrome` e adicione o caminho correto ao `config/flight-monitor.env`:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/home/SEU_USUARIO/.cache/ms-playwright/chromium-XXXX/chrome-linux64/chrome
```

Não suponha que o caminho de exemplo exista: verifique-o no host.

## 2. Teste antes de ativar o timer

```bash
node --test tests/node/flight-monitor.node-test.js
node scripts/run-flight-monitor.js --sample
node scripts/run-flight-monitor.js --dry-run
```

`--sample` **não acessa sites** e imprime preços **fictícios**, sem envio. `--dry-run` pesquisa os sites de verdade mas **não envia WhatsApp**. Sem opção, pesquisa e envia pela Cloud API. Os sete coletores existentes são chamados por data, sequencialmente, para não sobrecarregar o PC.

## 3. WhatsApp Cloud API

Para envio automático iniciado pelo monitor (fora da janela de conversa de 24 horas), configure um **template aprovado** no WhatsApp Manager. O adaptador envia oito parâmetros posicionais. Sugestão de corpo do template `tripscope_top5`, em português (Brasil):

```text
Monitor TripScope para {{1}}, no período {{2}}.
Top 5 preços observados:
1. {{3}}
2. {{4}}
3. {{5}}
4. {{6}}
5. {{7}}
Consulta: {{8}}.
Preços podem mudar. Confirme as condições nos links antes de comprar.
```

Os parâmetros 3–7 contêm data, preço, companhia, vendedor e URL. Posições sem oferta recebem um traço. **Aprovação e renderização de URLs dependem da Meta**; não há garantia de que esse template será aprovado exatamente como apresentado. Modifique o template/adaptador conforme necessário. Teste primeiro com destinatário autorizado e conta configurada. Pode haver cobrança por mensagem.

Configure `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TO` (DDI + DDD + número), `WHATSAPP_TEMPLATE_NAME` e `WHATSAPP_TEMPLATE_LANGUAGE` em `config/flight-monitor.env`. O script usa a API `POST /<PHONE_NUMBER_ID>/messages` da Meta e nunca imprime a credencial. O sucesso HTTP indica aceitação, **não confirmação da entrega**.

`WHATSAPP_MODE=text` existe apenas para testar em uma janela de atendimento válida; não é apropriado como padrão do agendamento horário.

## 4. Ativar horário com systemd (serviço de usuário)

A unidade incluída assume clone em `~/TripScope` e Node em `/usr/bin/node`. Ajuste o arquivo se seus caminhos forem diferentes. O arquivo `config/flight-monitor.env` deve ser privado.

```bash
mkdir -p ~/.config/systemd/user
cp deploy/systemd/tripscope-flight-monitor.{service,timer} ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now tripscope-flight-monitor.timer
systemctl --user list-timers tripscope-flight-monitor.timer
```

Para permanecer ativo após logout/reinicialização, habilite o *linger* uma única vez (pode exigir administrador):

```bash
sudo loginctl enable-linger "$USER"
```

O timer usa `OnCalendar=hourly` e `Persistent=true`: executa a cada hora cheia e recupera um disparo perdido após o computador voltar a ficar ligado. A unidade `oneshot` não inicia duas execuções simultâneas do **mesmo serviço**.

Comandos úteis:

```bash
systemctl --user start tripscope-flight-monitor.service  # executar agora
systemctl --user stop tripscope-flight-monitor.timer      # suspender agendamento
systemctl --user disable --now tripscope-flight-monitor.timer  # desativar
journalctl --user -u tripscope-flight-monitor.service -n 60 --no-pager
```

## Limites conhecidos

- A consulta de até 31 dias pode demorar vários minutos; é executada em sequência para economizar recursos. São sete fontes por data, sujeitas a bloqueio, CAPTCHA e mudanças nos sites. Nenhuma técnica de contorno é implementada.
- Os preços representam **ofertas observadas em cada rodada**, não o mercado inteiro, e incluem diferentes meios de pagamento. A URL pode ser somente uma pesquisa.
- A configuração e as credenciais ficam no computador Ubuntu; nesta versão, **não há API remota de controle**. Modifique o JSON e o timer para alterar o monitoramento.
- Nada foi enviado de fato ao WhatsApp nem instalado em um Ubuntu por esta implementação: essas etapas exigem credenciais e acesso ao computador.
