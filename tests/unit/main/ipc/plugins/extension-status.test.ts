/**
 * Die Statuswörter der Haupt-Teile (erweiterungen/28): gemerkt und gemeldet je Instanz, ein Wort außerhalb des
 * Manifests still weg, und mit dem Ende der Instanz (oder einem neuen Host) `null`.
 */
import { describe, expect, it, vi } from 'vitest'
import mitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import { userExtensions } from '@src/shared/contract/user-extensions'
import { readManifest } from '@src/shared/extension-api/manifest'
import { createExtensionStatus } from '@src/main/ipc/plugins/extension-status'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'

const read = readManifest(mitMenue)
if ('reason' in read) throw new Error(read.issues.join(', '))
const part: MainPart = { key: 'menue-zaehler', id: 'menue-zaehler', manifest: read.manifest, code: 'a' }

function setup() {
  let listener: ((parts: readonly MainPart[]) => void) | undefined
  const broadcast = vi.fn()
  const status = createExtensionStatus(
    { onParts: (given) => ((listener = given), { dispose: () => (listener = undefined) }) },
    broadcast
  )
  return { status, broadcast, parts: (parts: readonly MainPart[]) => listener?.(parts) }
}

describe('createExtensionStatus (erweiterungen/28)', () => {
  it('merkt und meldet das Wort einer laufenden Instanz; dasselbe noch einmal still', () => {
    const { status, broadcast, parts } = setup()
    parts([part])
    status.set('menue-zaehler', 'counted')
    status.set('menue-zaehler', 'counted')
    expect(status.wordOf('menue-zaehler')).toBe('counted')
    expect(broadcast.mock.calls).toEqual([[userExtensions.status, { key: 'menue-zaehler', word: 'counted' }]])
  })

  it('unbekannt oder nicht laufend: still weg', () => {
    const { status, broadcast, parts } = setup()
    status.set('menue-zaehler', 'counted')
    parts([part])
    status.set('menue-zaehler', 'fremd')
    status.set('andere', 'counted')
    expect(status.wordOf('menue-zaehler')).toBeUndefined()
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('null nimmt es weg; das Ende der Instanz und ein neuer Host melden null', () => {
    const { status, broadcast, parts } = setup()
    parts([part])
    status.set('menue-zaehler', 'counted')
    status.set('menue-zaehler', null)
    expect(broadcast).toHaveBeenLastCalledWith(userExtensions.status, { key: 'menue-zaehler', word: null })
    status.set('menue-zaehler', 'cleared')
    parts([])
    expect(status.wordOf('menue-zaehler')).toBeUndefined()
    expect(broadcast).toHaveBeenLastCalledWith(userExtensions.status, { key: 'menue-zaehler', word: null })
    parts([part])
    status.set('menue-zaehler', 'counted')
    // Neu geladen (anderer Code): Das Wort geht mit der alten Instanz.
    parts([{ ...part, code: 'b' }])
    expect(status.wordOf('menue-zaehler')).toBeUndefined()
  })
})
