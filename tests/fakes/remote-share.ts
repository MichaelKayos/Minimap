import { vi } from 'vitest'
import type { RemoteShare } from '@src/main/ports/remote-control'
import type { RemoteDetails } from '@src/shared/remote'

/** Eine laufende Freigabe ohne Server; ihre Aufrufe zählt der Test. */
export const fakeRemoteShare = () => ({
  unsaved: vi.fn<RemoteShare['unsaved']>(),
  save: vi.fn<RemoteShare['save']>(async () => {}),
  url: 'https://example.test',
  code: 'test',
  remembered: () => false,
  details: (): RemoteDetails => ({ devices: [], fingerprint: '', custom: false, firewall: 'unknown', checked: true }),
  invite: vi.fn<RemoteShare['invite']>(),
  manage: vi.fn<RemoteShare['manage']>(async () => {}),
  forget: vi.fn<RemoteShare['forget']>(async () => {}),
  dispose: vi.fn<RemoteShare['dispose']>()
})
