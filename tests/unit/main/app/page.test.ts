import type { WebContents } from 'electron'
import { describe, expectTypeOf, it } from 'vitest'
import type { PageContents } from '@src/main/adapters/electron/window-connection'

describe('Port „Seite“', () => {
  // Geprüft von `npm run typecheck`. Seit architecture/112 ist die Seite eine Verbindung mit einer
  // Kennung des Kerns; `WebContents` erfüllt sie nicht mehr selbst, sondern passt ohne Anpassung in
  // die eine Hülle (`adapters/electron/window-connection.ts`).
  it('wird von WebContents ohne Anpassung in die Hülle erfüllt', () => {
    expectTypeOf<WebContents>().toExtend<PageContents>()
  })
})
