/**
 * Eine Seite (Port `Page`) für Tests ohne Fenster: Sie lebt, lädt nicht und ist
 * nicht abgestürzt; `send` zeichnet jede Sendung auf.
 */
import { vi, type Mock } from 'vitest'
import type { Page } from '@src/main/ports/page'

export type FakePage = Page & { send: Mock<Page['send']> }

export function fakePage(id: number): FakePage {
  return {
    id,
    send: vi.fn<Page['send']>(),
    isDestroyed: () => false,
    isCrashed: () => false,
    isLoading: () => false
  }
}
