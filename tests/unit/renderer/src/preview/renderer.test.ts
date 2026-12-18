import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RenderJob } from '@src/renderer/src/preview/render-job'
import { createRenderer } from '@src/renderer/src/preview/renderer'

class RenderWorker {
  onmessage?: (event: { data: { id: number; result: object } }) => void
  onerror?: (event: { message: string }) => void
  terminate = vi.fn()
  postMessage = vi.fn<(request: { id: number; job: RenderJob }) => void>()

  reply(result: object, index = 0): void {
    const { id } = this.postMessage.mock.calls[index]![0]
    this.onmessage?.({ data: { id, result } })
  }
}

function setup(reuse = false) {
  const workers: RenderWorker[] = []
  vi.stubGlobal(
    'Worker',
    class extends RenderWorker {
      constructor() {
        super()
        workers.push(this)
      }
    }
  )
  const done = vi.fn()
  const renderer = createRenderer(done, reuse)
  return { renderer, done, workers }
}

const markdown = (text: string) => ({ kind: 'markdown', profile: 'file', text, uiLanguage: 'de' }) as const
const source = { kind: 'code', fileName: 'text.md', text: '# Test' } as const
const documentJob = markdown(source.text)
const result = { html: '<h1>Test</h1>' }

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Wiederverwendung in der Dateivorschau', () => {
  it('braucht beim erneuten Wechsel zwischen Markdown und Code keinen weiteren Auftrag', () => {
    const { renderer, done, workers } = setup()
    renderer.render(documentJob)
    const worker = workers[0]!
    worker.reply(result)
    renderer.render(source)
    worker.reply({ html: 'Code' }, 1)
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
    renderer.render({ ...documentJob })
    expect(done).toHaveBeenLastCalledWith(documentJob, result)
    renderer.render({ ...source })
    expect(done).toHaveBeenLastCalledWith(source, { html: 'Code' })
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
    renderer.close()
    expect(worker.terminate).toHaveBeenCalledOnce()
    renderer.render(documentJob)
    expect(workers[1]!.postMessage).toHaveBeenCalledOnce()
  })

  it('trennt Inhalt, Sprache und weitere Auftragsdaten wie das Profil', () => {
    const { renderer, workers } = setup()
    const ticket = { ...documentJob, profile: 'ticket' } as const
    renderer.render(documentJob)
    const worker = workers[0]!
    worker.reply(result)
    renderer.render(ticket)
    worker.reply(result, 1)
    renderer.render({ ...ticket, uiLanguage: 'en' })
    worker.reply(result, 2)
    renderer.render({ ...ticket, uiLanguage: 'en' })
    expect(worker.postMessage).toHaveBeenCalledTimes(3)
    renderer.render({ ...ticket, uiLanguage: 'en', text: 'Neu' })
    expect(worker.postMessage).toHaveBeenCalledTimes(4)
  })

  it('behält weder Fehlschläge noch übergroße Zusatzdaten', () => {
    const { renderer, workers } = setup()
    renderer.render(documentJob)
    const worker = workers[0]!
    worker.reply({})
    renderer.render(documentJob)
    const large = { ...result, blocks: [{ text: 'x'.repeat(3_000_000) }] }
    worker.reply(large, 1)
    renderer.render(documentJob)
    expect(worker.postMessage).toHaveBeenCalledTimes(3)
  })

  it('liefert von mehreren Änderungen nur die jüngste und ignoriert verspätete Antworten', () => {
    const { renderer, done, workers } = setup()
    renderer.render(markdown('eins'))
    renderer.render(markdown('zwei'))
    renderer.render(markdown('drei'))
    const worker = workers[0]!
    worker.reply({ html: 'eins' })
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
    worker.reply(result, 1)
    worker.reply({ html: 'eins' })
    expect(done).toHaveBeenCalledExactlyOnceWith(markdown('drei'), result)
  })

  it('verwirft laufende und wartende Aufträge bei einem Treffer', () => {
    const { renderer, done, workers } = setup()
    renderer.render(documentJob)
    const worker = workers[0]!
    worker.reply(result)
    renderer.render(markdown('Zwischenstand'))
    renderer.render(markdown('Entwurf'))
    renderer.render(documentJob)
    worker.reply({ html: 'Zwischenstand' }, 1)
    expect(done).toHaveBeenCalledTimes(2)
    expect(done).toHaveBeenLastCalledWith(documentJob, result)
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
  })

  it('behält für Textsammlungen die Zuordnung zum aufrufenden Auftrag', () => {
    const { renderer, done, workers } = setup()
    const job: RenderJob = { kind: 'markdowns', profile: 'chat', texts: ['a'], uiLanguage: 'de' }
    renderer.render(job)
    const worker = workers[0]!
    worker.reply({ htmls: ['a'] })
    expect(done.mock.calls[0]![0]).toBe(job)
    renderer.render(job)
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
  })

  it.each(['Fehler', 'Zeitlimit'])('startet nach %s neu und ignoriert den alten Worker', (reason) => {
    const { renderer, done, workers } = setup()
    renderer.render(documentJob)
    const first = workers[0]!
    if (reason === 'Fehler') first.onerror?.({ message: 'Fehler' })
    else vi.advanceTimersByTime(20_000)
    expect(first.terminate).toHaveBeenCalledOnce()
    expect(done).toHaveBeenCalledExactlyOnceWith(documentJob, {})
    renderer.render(documentJob)
    first.reply({ html: 'zu spät' })
    workers[1]!.reply(result)
    expect(done).toHaveBeenCalledTimes(2)
    expect(done).toHaveBeenLastCalledWith(documentJob, result)
  })
})

it('übernimmt nur einen freien Worker und trennt Antworten und Cache der nächsten Datei', () => {
  const { renderer, done, workers } = setup(true)
  renderer.render(documentJob)
  const worker = workers[0]!
  worker.reply(result)
  renderer.close()
  expect(worker.terminate).not.toHaveBeenCalled()
  const nextDone = vi.fn()
  const next = createRenderer(nextDone, true)
  next.render(documentJob)
  expect(workers).toHaveLength(1)
  expect(worker.postMessage).toHaveBeenCalledTimes(2)
  worker.reply({ html: 'verspätet' }, 0)
  expect(nextDone).not.toHaveBeenCalled()
  worker.reply(result, 1)
  expect(nextDone).toHaveBeenCalledExactlyOnceWith(documentJob, result)
  expect(done).toHaveBeenCalledOnce()
  next.close()
  vi.advanceTimersByTime(16000)
  expect(worker.terminate).toHaveBeenCalledOnce()
})
