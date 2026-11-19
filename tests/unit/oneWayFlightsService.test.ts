import { afterEach, describe, expect, it, vi } from 'vitest'
import { searchOneWayDate } from '../../src/services/oneWayFlightsService'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('consulta de ida por data', () => {
  it('interrompe uma consulta que não responde e permite tratar a data como falha', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
      const controller = new AbortController()
      controller.abort()
      return controller.signal
    })
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject: (reason: Error) => void) => {
      if (init.signal?.aborted) reject(new Error('timeout'))
      else init.signal?.addEventListener('abort', () => reject(new Error('timeout')))
    })))
    const promise = searchOneWayDate('POA', 'MAB', '2026-12-03', new AbortController().signal)
    const rejection = expect(promise).rejects.toThrow('timeout')
    await rejection
  })
})
