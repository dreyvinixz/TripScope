import type { IncomingMessage, ServerResponse } from 'node:http'
import { execFile } from 'node:child_process'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { validateMonitorConfig } from './digest.js'

const run = promisify(execFile)
const directory = join(process.cwd(), 'config')
const configPath = join(directory, 'flight-monitor.json')
const statusPath = join(directory, 'flight-monitor-status.json')
const timer = 'tripscope-flight-monitor.timer'
const service = 'tripscope-flight-monitor.service'

function isLocal(req: IncomingMessage) {
  const remote = req.socket.remoteAddress ?? ''
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) return false
  const host = req.headers.host ?? ''
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) return false
  const origin = req.headers.origin
  if (origin) {
    try { if (new URL(origin).host !== host || !/^https?:$/.test(new URL(origin).protocol)) return false } catch { return false }
  }
  return true
}

async function systemctl(...args: string[]) {
  const uid = typeof process.getuid === 'function' ? process.getuid() : undefined
  const env = !process.env.XDG_RUNTIME_DIR && uid !== undefined
    ? { ...process.env, XDG_RUNTIME_DIR: `/run/user/${uid}` }
    : process.env
  return run('systemctl', ['--user', ...args], { timeout: 15000, maxBuffer: 8192, env })
}

export async function handleMonitorControl(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, body: object) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)) }
  if (!isLocal(req)) return send(403, { error: 'Controle disponível somente neste computador.' })
  try {
    if (req.method === 'GET') {
      const enabled = await systemctl('is-enabled', timer).then(() => true).catch(() => false)
      const running = await systemctl('show', '--property=ActiveState', '--value', service)
        .then(({ stdout }) => ['activating', 'active'].includes(stdout.trim())).catch(() => false)
      const lastRun: unknown = await readFile(statusPath, 'utf8').then(text => JSON.parse(text) as unknown).catch(() => null)
      return send(200, { enabled, running, lastRun })
    }
    if (req.method !== 'POST' || !req.headers.origin || req.headers['content-type']?.split(';')[0] !== 'application/json') return send(405, { error: 'Método não permitido.' })
    let raw = ''
    for await (const chunk of req) { raw += String(chunk); if (raw.length > 4096) return send(413, { error: 'Dados muito grandes.' }) }
    const body = JSON.parse(raw) as { action?: string; config?: unknown }
    if (body.action === 'activate') {
      const config = validateMonitorConfig(body.config)
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const temp = `${configPath}.${process.pid}.tmp`
      await writeFile(temp, JSON.stringify({ origin: config.origin, destination: config.destination, startDate: config.startDate, endDate: config.endDate }, null, 2), { mode: 0o600 })
      await rename(temp, configPath)
      await systemctl('enable', '--now', timer)
    } else if (body.action === 'run') await systemctl('start', '--no-block', service)
    else if (body.action === 'stop') {
      await systemctl('disable', '--now', timer)
      await systemctl('stop', service)
    }
    else return send(400, { error: 'Ação inválida.' })
    return send(200, { ok: true })
  } catch { return send(500, { error: 'Não foi possível controlar o monitor. Verifique a configuração e o systemd do usuário no Ubuntu.' }) }
}
