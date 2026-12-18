import { describe, expect, it } from 'vitest'
import { followedPolicy } from '@src/renderer/src/preview/history-retention'

describe('Aufbewahrung der Lokalen Historie folgt dem gespeicherten Stand (app-rahmen/75)', () => {
  const synced = { enabled: true, days: 30, perFile: 50, mib: 250 }
  const stored = { enabled: false, days: 7, perFile: 10, mib: 100 }

  it('ohne ungespeicherte Eingabe zeigt das Formular den neuen Stand', () => {
    const next = followedPolicy({ ...synced }, synced, stored)
    expect(next).toEqual(stored)
    expect(next).not.toBe(stored)
  })

  it('mit ungespeicherter Eingabe bleibt die Eingabe', () => {
    const draft = { ...synced, days: 90 }
    expect(followedPolicy(draft, synced, stored)).toBe(draft)
  })
})
