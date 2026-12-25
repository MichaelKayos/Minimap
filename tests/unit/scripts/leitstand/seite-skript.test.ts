// Das Skript der Seite in einem nachgebauten Fenster: Knöpfe mit und ohne die Fähigkeiten des Artefakts.
import { Window } from 'happy-dom'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { TEXT } from '@scripts/leitstand/beschriftung.ts'
import { overview } from '@scripts/leitstand/rechnen.ts'
import { control } from '@scripts/leitstand/seite-skript.mjs'
import { toHtml } from '@scripts/leitstand/seite.ts'
import { NOW, runOf } from './leitstand.testutil.ts'

const run = runOf({
  title: 'Kasse',
  questions: [{ id: 'dauer', text: 'Wie lange?', recommendation: '30 Tage' }]
})

/** `claude` ist, was das Artefakt der Seite gibt; ohne ist sie eine Datei im Browser. */
function open(capabilities?: Record<string, unknown>) {
  const window = new Window({ url: 'https://seite.test/' })
  onTestFinished(() => window.happyDOM.close())
  const html = toHtml(overview(run, [], { now: NOW }), { pdf: true })
  const [body = '', code = ''] = html.replace(/<link[^>]*>/u, '').split('<script>')
  window.document.write(body)
  const fetch = vi.fn(async () => ({ ok: true, blob: async () => 'PDF' }))
  const use = vi.fn(async (name: string) => capabilities?.[name] ?? null)
  const page = {
    document: window.document,
    localStorage: window.localStorage,
    fetch,
    ...(capabilities && { claude: { use } })
  }
  new Function('globalThis', code.split('</script>')[0] ?? '')(page)
  const find = (selector: string) => window.document.querySelector(selector) as unknown as HTMLButtonElement
  return { find, fetch, said: () => find('.ask .said').textContent }
}

describe('Knopf für das PDF', () => {
  it('ist als Datei ein einfacher Link auf die Datei daneben', () => {
    const { find } = open()
    expect(find('.pdf').hidden).toBe(false)
    expect(find('.pdf').getAttribute('href')).toBe('leitstand.pdf')
  })

  it('gibt im Artefakt die mitveröffentlichte Datei über downloads heraus, eine Ablehnung bleibt still', async () => {
    const save = vi.fn().mockRejectedValue({ code: 'declined' })
    const { find, fetch } = open({ downloads: { save } })
    await vi.waitFor(() => expect(find('.pdf').hidden).toBe(false))
    find('.pdf').click()
    await vi.waitFor(() =>
      expect(save).toHaveBeenCalledWith({ filename: 'leitstand-kasse-2026-01-05.pdf', data: 'PDF' })
    )
    expect(fetch).toHaveBeenCalledWith('leitstand.pdf')
  })

  it('bleibt verborgen, wenn das Artefakt nichts herausgeben darf', async () => {
    const { find } = open({})
    await new Promise((done) => setTimeout(done, 0))
    expect(find('.pdf').hidden).toBe(true)
  })
})

describe('Antwort auf eine Frage', () => {
  it('steht danach in der Datenbank, mit Frage und angenommener Empfehlung', async () => {
    const set = vi.fn().mockResolvedValue(undefined)
    const doc = vi.fn(() => ({ set, onSnapshot: vi.fn() }))
    const { find, said } = open({ db: { doc } })
    find('[data-choice=empfehlung]').click()
    await vi.waitFor(() => expect(said()).toContain('Empfehlung angenommen. Der Art-Director liest es'))
    expect(doc).toHaveBeenCalledWith('answers/dauer')
    expect(set.mock.calls[0]?.[0]).toMatchObject({
      question: 'Wie lange?',
      choice: 'empfehlung',
      recommendation: '30 Tage'
    })
  })

  it('steht ohne Datenbank als Satz zum Kopieren da', async () => {
    const { find, said } = open()
    find('[data-choice=anders]').click()
    find('#text-dauer').value = 'Ein Jahr'
    find('[data-choice=senden]').click()
    await vi.waitFor(() => expect(said()).toBe('Hier nicht gespeichert. Schreib das im Chat: „Wie lange? Ein Jahr“'))
  })
})

describe('Was schon gespeichert ist', () => {
  const at = '2026-01-05T11:00:00Z'
  /** Ruft das Skript im selben Prozess auf; `stored` ist, was die Datenbank unter einem Pfad schon hat. */
  function reopen(stored: Record<string, object>) {
    const window = new Window({ url: 'https://seite.test/' })
    onTestFinished(() => window.happyDOM.close())
    onTestFinished(() => void vi.unstubAllGlobals())
    window.document.write(toHtml(overview(run, [], { now: NOW })).split('<script>')[0] ?? '')
    const doc = (path: string) => ({
      onSnapshot: (tell: (snap: object) => void) => tell({ exists: path in stored, data: () => stored[path] })
    })
    vi.stubGlobal('document', window.document)
    vi.stubGlobal('localStorage', window.localStorage)
    vi.stubGlobal('claude', { use: async () => ({ doc }) })
    control(TEXT.script)
    const textOf = (selector: string) => window.document.querySelector(selector)?.textContent
    return { said: () => textOf('.ask .said'), pressed: () => textOf('[aria-pressed=true]') }
  }

  it('steht nach dem Neuladen wieder da, mit der Quittung, und das Tempo ist gedrückt', async () => {
    const { said, pressed } = reopen({
      'answers/dauer': { at, question: 'Wie lange?', text: 'Ein Jahr', gelesen: at, ergebnis: 'Eingetragen.' },
      'steuerung/tempo': { at, value: 'anhalten', text: 'Alles anhalten' }
    })
    await vi.waitFor(() => expect(said()).toMatch(/^Gespeichert .*: Ein Jahr\. Angekommen: Eingetragen\.$/u))
    await vi.waitFor(() => expect(pressed()).toBe('Alles anhalten'))
  })

  it('zählt nicht, wenn die Antwort einer früheren Fassung der Frage galt', async () => {
    const { said, pressed } = reopen({
      'answers/dauer': { at, question: 'Früher?', text: 'Ein Jahr' },
      'steuerung/tempo': { at, value: 'weiter', text: 'Weiter' }
    })
    await vi.waitFor(() => expect(pressed()).toBe('Weiter wie geplant'))
    expect(said()).toBe('')
  })
})
