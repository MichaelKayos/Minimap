/**
 * Ereignisse des Zugriffs der Agenten-API (agenten-zugriff/07, Q9): Ursprung ist das Register
 * `main/agent-api/access-register.ts`. Die Nutzlast nennt den Halter nur über seine Kennung (`holder` mit `kind`
 * `agent` und `agentId` oder `kind` `client` und `clientId`), nie den Namen, den der Nutzer einem Client gibt.
 */
import * as v from 'valibot'
import { ACCESS_DURATIONS, ACCESS_ENDINGS, GRANT_LEVELS } from '../../agent-api/access'
import { accessHolderSchema } from '../../agent-api/access-overview'
import { coreEvent, environment, inGroup } from './define'

/** Wer hält: genau ein Agent oder genau ein Client, das Schema lässt nichts anderes zu. */
const holder = { holder: accessHolderSchema }
const level = v.picklist(GRANT_LEVELS)

export const accessEvents = inGroup('app', [
  coreEvent(
    'access.requested',
    'A caller of the agent API asked for an access level it does not hold yet.',
    {
      environment,
      ...holder,
      level
    },
    { environment: '/projects/demo', holder: { kind: 'agent', agentId: 'claude-code' }, level: 'see' }
  ),
  coreEvent(
    'access.granted',
    'The user granted a caller of the agent API an access level for a period.',
    {
      environment,
      ...holder,
      level,
      duration: v.picklist(ACCESS_DURATIONS)
    },
    { environment: '/projects/demo', holder: { kind: 'client', clientId: 'c-7f3a' }, level: 'control', duration: '15m' }
  ),
  coreEvent(
    'access.ended',
    'An access of the agent API ended: its period ran out, the user revoked it, or the user declined the request.',
    {
      environment,
      ...holder,
      level,
      ending: v.picklist(ACCESS_ENDINGS)
    },
    {
      environment: '/projects/demo',
      holder: { kind: 'agent', agentId: 'claude-code' },
      level: 'see',
      ending: 'expired'
    }
  )
])
