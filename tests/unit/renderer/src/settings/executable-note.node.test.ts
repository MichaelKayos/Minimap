import { expect, it } from 'vitest'
import { executableNote } from '@src/renderer/src/settings/executable-note'

const words = { installed: 'Installiert', incompatible: 'Nicht kompatibel', missing: 'Nicht gefunden' }

it('nennt den gefundenen Pfad mit „Installiert“ und bleibt ohne Pfad leer', () => {
  expect(executableNote({ value: '/usr/bin/codex' }, words)).toBe('Installiert · /usr/bin/codex')
  expect(executableNote({ value: null }, words)).toBe('')
})

it('bleibt nach einem Abbruch leer und nennt sonst ein Wort für den Grund', () => {
  expect(executableNote({ reason: 'canceled' }, words)).toBe('')
  expect(executableNote({ reason: 'incompatible' }, words)).toBe('Nicht kompatibel')
  expect(executableNote({ reason: 'not-installed' }, words)).toBe('Nicht gefunden')
  expect(executableNote({ reason: 'storage' }, words)).toBe('Nicht gefunden')
})
