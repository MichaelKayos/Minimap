import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { worker } from '@src/main/adapters/remote-control/install'

describe('Service Worker der Handyseite', () => {
  it('fängt keine Anfragen ab, damit der Browser die Warnung zum Zertifikat selbst zeigt (remote-control/73)', () => {
    const events: string[] = []
    runInNewContext(worker, { self: { addEventListener: (name: string) => events.push(name) } })
    expect(events).toEqual(['install', 'activate', 'notificationclick'])
  })
})
