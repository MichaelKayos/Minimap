/**
 * Der Arbeits-Thread der Vorschau als Fake für die Tests von `FilePreview.vue`.
 * Ohne Komponente, damit `vi.mock` ihn laden kann, bevor sie den Renderer lädt:
 * `vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)`.
 */
import { vi } from 'vitest'

/** Der Arbeits-Thread färbt nur ein. Ein Test kann ihm ein Ergebnis vorgeben, dann antwortet er sofort. */
export const worker = { html: undefined as ((job: { kind: string }) => string) | undefined }

export const rendererMock = {
  createRenderer: (done: (job: { kind: string }, result: { html?: string }) => void) => ({
    render: (job: { kind: string }) => {
      if (worker.html) done(job, { html: worker.html(job) })
    },
    close: vi.fn()
  })
}
