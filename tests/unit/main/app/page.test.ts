import type { WebContents } from 'electron'
import { describe, expectTypeOf, it } from 'vitest'
import type { Page } from '../../../../src/main/ports/page'

describe('Port „Seite“', () => {
  // Geprüft von `npm run typecheck`: Die Aufrufer übergeben weiter das echte `WebContents`.
  it('wird von WebContents ohne Hülle erfüllt', () => {
    expectTypeOf<WebContents>().toExtend<Page>()
  })
})
