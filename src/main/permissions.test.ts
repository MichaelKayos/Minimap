import { expect, it } from 'vitest'
import { allowsPermission } from './permissions'

it('lehnt jede Rechte-Anfrage der Oberfläche ab, außer Text in die Zwischenablage zu schreiben', () => {
  for (const permission of ['media', 'geolocation', 'notifications', 'midi', 'pointerLock', 'fullscreen', 'openExternal', 'clipboard-read', 'unknown']) {
    expect(allowsPermission(permission), permission).toBe(false)
  }
  // Die Knöpfe „Kopieren“ der Oberfläche nutzen navigator.clipboard.writeText.
  expect(allowsPermission('clipboard-sanitized-write')).toBe(true)
})
