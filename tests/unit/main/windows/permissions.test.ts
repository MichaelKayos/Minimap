import { expect, it } from 'vitest'
import { allowsPermission } from '../../../../src/main/windows/permissions'

it('lehnt jede Rechte-Anfrage der Oberfläche ab', () => {
  for (const permission of [
    'media',
    'geolocation',
    'notifications',
    'midi',
    'pointerLock',
    'fullscreen',
    'openExternal',
    'clipboard-read',
    'clipboard-sanitized-write',
    'unknown'
  ]) {
    expect(allowsPermission(permission), permission).toBe(false)
  }
})
