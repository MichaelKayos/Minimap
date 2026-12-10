// Ob ein Dialog offen ist, fragt die Oberfläche den Stapel der Overlays (app-rahmen/52),
// nicht das DOM: Ein Dialog, der nachlädt, steht dort schon, im DOM noch nicht.
import { describe, expect, it } from 'vitest'
import { findings, probe, source } from './proben'

const dialogQuery = /^no-restricted-syntax: Offene Dialoge fragt die Oberfläche beim Stapel/

async function reported(file: string, line: string): Promise<boolean> {
  return (await findings(file, source(file, line))).some((finding) => dialogQuery.test(finding))
}

describe('Keine Abfrage des DOM nach offenen Dialogen (app-rahmen/52)', { timeout: 30_000 }, () => {
  it.each([
    "export const open = document.querySelector('dialog[open]')",
    "export const open = !!document.querySelector('main dialog:modal')",
    'export const open = document.querySelectorAll(`dialog[open]`).length',
    "export const open = (element: Element) => element.closest('dialog[open]')"
  ])('meldet %s in Komponente, Store, Composable und reinem Modul', async (line) => {
    for (const file of [probe.vue, probe.store, probe.composable, probe.renderer]) {
      expect([file, await reported(file, line)]).toEqual([file, true])
    }
  })

  it('lässt andere Selektoren und den Hauptprozess durch', async () => {
    expect(await reported(probe.vue, "export const open = document.querySelector('details[open]')")).toBe(false)
    expect(await reported(probe.vue, "export const open = document.querySelector('dialog')")).toBe(false)
    expect(await reported(probe.main, "export const open = 'dialog[open]'")).toBe(false)
  })
})
