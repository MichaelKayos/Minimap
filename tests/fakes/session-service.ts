import { starterEntrance } from '@src/main/agent-api/starter-entrance'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { fakePage } from './connection'
import { createSessionRegister, createSessionService } from '@src/main/sessions'

/** Tests können das Register vorbelegen und den angeschlossenen Dienst wie im Kern verwenden. */
export function testSessionRegister(...args: Parameters<typeof createSessionRegister>) {
  const register = createSessionRegister(...args)
  return { ...register, ...createSessionService(register, undefined, starterEntrance(AGENT_OPERATIONS)) }
}

export function confirmedSession() {
  const window = fakePage(1)
  return { window, current: () => !window.isClosed(), confirm: async () => true }
}
