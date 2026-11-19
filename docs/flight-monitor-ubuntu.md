# TripScope — monitor de passagens no Ubuntu

O monitor utiliza **os coletores existentes** em `server/flights/handleOneWay.ts`. Não precisa abrir o site nem iniciar Vite: uma execução consulta cada data do intervalo de ida e monta os **cinco menores preços observados**, por valor em reais, com fontes e links. A cobertura é parcial: links podem abrir a pesquisa no vendedor, sem garantir tarifa fixa.

O único fluxo de passagens habilitado na interface local é **PASSAGENS / SOMENTE IDA**. A busca antiga de ida e volta e sua rota local ficam desativadas; os arquivos permanecem no repositório. O monitor consulta as datas em sequência, reutiliza um contexto por data e limita cada data a três vendedores simultâneos. Cada data inicia seu próprio navegador para isolar falhas entre rodadas.

A interface local oferece **Ativar monitoramento**, **Executar agora** e **Parar monitoramento**. A configuração é gravada no Ubuntu; o serviço executa sem o navegador aberto. Os controles administrativos são aceitos somente em acesso local via `localhost` ou `127.0.0.1`, para reduzir exposição. Se usar outro computador, crie um túnel SSH e acesse o endereço local do túnel; não exponha Vite publicamente.

## 1. Preparar o Ubuntu

Instale **Node.js 24** de fonte confiável, por exemplo com o instalador oficial da distribuição Node.js em [nodejs.org](https://nodejs.org/en/download), e confirme `node -v`. No terminal do usuário que executará o monitor:

```bash
git clone https://github.com/dreyvinixz/TripScope.git ~/TripScope
cd ~/TripScope
git switch feat/ubuntu-hourly-flight-monitor-2026-11-19
npm ci
cp config/flight-monitor.example.json config/flight-monitor.json
cp config/flight-monitor.env.example config/flight-monitor.env
chmod 600 config/flight-monitor.env
```

Altere `config/flight-monitor.json` com códigos IATA e datas inclusivas, no máximo 31 dias por configuração. `maxPriceBRL` pode ser `null` (sem limite). A cada execução, datas passadas são ignoradas. Quando o intervalo expira, o monitor sai sem enviar mensagem.

O projeto instala `playwright-core` e o Chromium empacotado em `@sparticuz/chromium`; esse é o navegador padrão do monitor e dispensa download separado. Opcionalmente, para usar o Chromium gerenciado pelo Playwright, instale-o e aponte `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` para o binário:

```bash
npx playwright install chromium
```

Se o sistema reportar bibliotecas Linux ausentes ao usar o navegador gerenciado pelo Playwright, instale os pacotes de sistema indicados pelo Playwright com uma conta administradora.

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

`--sample` **não acessa sites** e imprime preços **fictícios**, sem envio. `--dry-run` pesquisa os sites de verdade mas **não envia WhatsApp**. Sem token, a execução imprime o relatório no terminal. Com credenciais, envia pela Cloud API. As datas são consultadas sequencialmente com o mesmo navegador; os fornecedores de cada data têm falhas independentes.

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

Sem credenciais, deixe `WHATSAPP_TOKEN` vazio: a execução imprime a mensagem de demonstração no terminal e não faz chamada de envio. Para habilitar mensagens reais, configure `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TO` (DDI + DDD + número), `WHATSAPP_TEMPLATE_NAME` e `WHATSAPP_TEMPLATE_LANGUAGE` em `config/flight-monitor.env`. O script usa a API `POST /<PHONE_NUMBER_ID>/messages` da Meta e nunca imprime a credencial. O sucesso HTTP indica aceitação, **não confirmação da entrega**.

`WHATSAPP_MODE=text` existe apenas para testar em uma janela de atendimento válida; não é apropriado como padrão do agendamento horário.

## 4. Ativar horário com systemd (serviço de usuário)

O instalador identifica o caminho do projeto e do Node e cria as unidades de usuário. O arquivo `config/flight-monitor.env` deve ser privado. A instalação não ativa o timer automaticamente.

```bash
bash scripts/install-flight-monitor.sh
systemctl --user enable --now tripscope-flight-monitor.timer  # ou ative pela interface local
systemctl --user list-timers tripscope-flight-monitor.timer
```

Para permanecer ativo após logout/reinicialização, habilite o *linger* uma única vez (pode exigir administrador):

```bash
sudo loginctl enable-linger "$USER"
```

O timer usa `OnCalendar=hourly` e `Persistent=true`: executa a cada hora cheia e recupera um disparo perdido após o computador voltar a ficar ligado. O worker usa `flock` no Linux para impedir sobreposição entre execuções manuais e agendadas.

Comandos úteis:

```bash
export PATH="$HOME/.local/bin:$PATH"
export XDG_RUNTIME_DIR="/run/user/$(id -u)"      # necessário em algumas sessões SSH
cd ~/TripScope
npm run dev -- --host 127.0.0.1                    # abrir a interface de controle local
systemctl --user start tripscope-flight-monitor.service  # executar agora
systemctl --user stop tripscope-flight-monitor.timer      # suspender agendamento
systemctl --user disable --now tripscope-flight-monitor.timer  # desativar
journalctl --user -u tripscope-flight-monitor.service -n 60 --no-pager
```

Feche o Vite com Ctrl+C quando terminar de usar o painel. Para abrir de outro computador, mantenha o Vite vinculado a `127.0.0.1` e crie um túnel SSH local, por exemplo `ssh -L 5173:127.0.0.1:5173 ginfolab@100.107.190.8`; depois acesse `http://localhost:5173`.

## Limites conhecidos

- A consulta de até 31 dias pode demorar vários minutos. São nove fontes por data, sujeitas a bloqueio, CAPTCHA e mudanças nos sites. Nenhuma técnica de contorno é implementada.
- Os preços representam **ofertas observadas em cada rodada**, não o mercado inteiro, e incluem diferentes meios de pagamento. A URL pode ser somente uma pesquisa.
- A configuração e as credenciais ficam no computador Ubuntu. Os controles administrativos atendem apenas conexões locais e exigem origem local correspondente para alterações.
- A instalação no Ubuntu pode ser feita sem credenciais; sem token o monitor apenas imprime a mensagem. O envio real ao WhatsApp depende de credenciais válidas e template aprovado pela Meta.
