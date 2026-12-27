/**
 * Der Zusammenbau in Phasen (prozesse-und-zusammenbau/03): Die Reihenfolge, in der er seine Ressourcen anmeldet (`own`),
 * ist rückwärts der Abbau, und `quitSteps` leitet daraus die Schritte beim Beenden ab (architecture/89). Wer Teile
 * umordnet, sieht es hier. Dazu der Start, bei dem ein Teil einen späteren zu früh fragt.
 */
import { expect, it, vi } from 'vitest'
import { compose } from '@src/main/app/compose'
import { fakeShell, parts, settle, useComposeFolder } from './compose-fakes'

useComposeFolder()

/** Der Bereich des Zusammenbaus, wie ihn `compose` zurückgibt. */
type Composed = ReturnType<typeof compose> & { quitSteps(): { name?: string }[] }

it('beendet in fester Reihenfolge: Terminals, dann Sandboxes, dann Einstellungen und Endpunkt, zuletzt der Abbau', async () => {
  const composed = compose(parts('win32'), fakeShell().shell) as Composed
  await settle()
  const steps = composed.quitSteps().map(({ name }) => name)
  composed.dispose()
  expect(steps).toEqual([
    'sandbox.tidy',
    // Die Abos der Routen (`read`, `set`, `observe`) haben keinen Namen.
    undefined,
    'terminals.detach',
    'diagnostics.stop',
    'terminals.settle',
    'sandboxes.delete',
    'extensions.relaunch',
    'native.stop',
    'settings',
    'mcp-endpoint.stop',
    'dispose'
  ])
})

it('fragt ein Teil einen späteren schon beim Bauen, endet der Start mit dessen Namen', () => {
  const { shell, spy } = fakeShell()
  const printed = vi.spyOn(console, 'error').mockImplementation(() => {})
  const given = parts()
  const windows: typeof given.windows = (needs) => {
    needs.quitting()
    return given.windows(needs)
  }
  compose({ ...given, windows }, shell)
  expect(given.system.dialog.fatal).toHaveBeenCalledWith(
    expect.any(String),
    expect.stringContaining('compose: not ready: quitting')
  )
  expect(spy.exit).toHaveBeenCalledWith(1)
  printed.mockRestore()
})
