import { mkdir, mkdtemp, readFile, realpath, rm, truncate, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { PREVIEW_HTML_BYTES } from '@src/shared/explorer'
import { frameUrl, PREVIEW_SCHEME, type PreviewTicket } from '@src/shared/preview-frame'
import { createPreviewTickets, LOADS_PER_VERSION } from '@src/main/explorer/preview-tickets'
import { FRAME_CSP, frameResponse, handlePreviewScheme, readFrameDocument } from '@src/main/explorer/preview-frame'
import type { SchemeResponse } from '@src/main/ports/app-shell'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

const tickets = createPreviewTickets()
let root: string
let environment: AbsolutePath

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-frame-')))
  environment = absolutePath(join(root, 'projekt'))
  await mkdir(join(environment, 'docs'), { recursive: true })
  await writeFile(join(root, 'geheim.html'), '<p>geheim</p>')
})

afterAll(() => rm(root, { recursive: true, force: true }))

async function file(name: string, content: string): Promise<string> {
  await writeFile(join(environment, name), content)
  return name
}

/** Eine Adresse mit gültigem Ticket für diese Datei. */
function urlFor(entry: string): { url: string; nextUrl(): string; dispose(): void } {
  const issued = tickets.issueTicket({ environmentPath: environment, slot: 'p1', entry: entryPath(entry) })
  return { url: issued.nextUrl(), nextUrl: () => issued.nextUrl(), dispose: () => issued.dispose() }
}

const text = (response: SchemeResponse): string => Buffer.from(response.body ?? []).toString()

function expectNotFound(response: SchemeResponse): void {
  expect(response).toEqual({ status: 404 })
}

describe('readFrameDocument', () => {
  it('liefert die Bytes einer HTML-Datei', async () => {
    const name = await file('seite.html', '<h1>Hallo</h1>')
    expect(
      Buffer.from((await readFrameDocument(environmentFiles, environment, entryPath(name))) ?? []).toString()
    ).toBe('<h1>Hallo</h1>')
  })

  it('liest nichts über einen Verweis nach außen', async ({ skip }) => {
    if (!(await tryFileSymlink(join(root, 'geheim.html'), join(environment, 'raus.html')))) {
      skip('Dieses System erlaubt keinen Verweis auf eine Datei.')
    }
    expect(await readFrameDocument(environmentFiles, environment, entryPath('raus.html'))).toBeUndefined()
  })

  it.each([
    ['eine andere Art', async () => file('notiz.md', '# Notiz')],
    ['eine fehlende Datei', async () => 'fehlt.html'],
    [
      'einen Ordner',
      async () => {
        await mkdir(join(environment, 'ordner.html'), { recursive: true })
        return 'ordner.html'
      }
    ],
    [
      'eine Datei über der Grenze',
      async () => {
        const name = await file('riesig.html', '')
        await truncate(join(environment, name), PREVIEW_HTML_BYTES + 1)
        return name
      }
    ],
    ['einen Pfad hinaus', async () => '../geheim.html']
  ])('liefert nichts für %s', async (_case, entry) => {
    expect(await readFrameDocument(environmentFiles, environment, entryPath(await entry()))).toBeUndefined()
  })
})

describe('frameResponse', () => {
  it('liefert die Datei mit den Kopfzeilen der Spec', async () => {
    const name = await file('docs/index.html', '<script>1</script>')
    const { url, dispose } = urlFor(name)
    const response = await frameResponse(environmentFiles, tickets, url)
    dispose()
    expect(response.status).toBe(200)
    expect(response.headers).toEqual({
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': FRAME_CSP,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'X-DNS-Prefetch-Control': 'off'
    })
    expect(text(response)).toBe('<script>1</script>')
  })

  it('liefert eine leere Datei leer', async () => {
    const { url, dispose } = urlFor(await file('leer.html', ''))
    const response = await frameResponse(environmentFiles, tickets, url)
    dispose()
    expect(response.status).toBe(200)
    expect(text(response)).toBe('')
  })

  it.for([
    { characters: 'Leerzeichen, Umlaut und #', name: 'Über uns #1.html' },
    { characters: '?', name: 'Wer sind wir?.html' }
  ])('liefert eine Datei mit $characters im Namen', async ({ name }, { skip }) => {
    if (process.platform === 'win32' && name.includes('?')) skip('Windows erlaubt kein ? in Dateinamen.')
    const { url, dispose } = urlFor(await file(name, '<p>ok</p>'))
    const response = await frameResponse(environmentFiles, tickets, url)
    dispose()
    expect(response.status).toBe(200)
    expect(text(response)).toBe('<p>ok</p>')
  })

  it('kennt kein unbekanntes Ticket', async () => {
    expectNotFound(await frameResponse(environmentFiles, tickets, frameUrl('b'.repeat(64) as PreviewTicket, 1)))
  })

  it('kennt kein beendetes Ticket', async () => {
    const { url, dispose } = urlFor(await file('beendet.html', '<p>'))
    dispose()
    expectNotFound(await frameResponse(environmentFiles, tickets, url))
  })

  it('liefert nichts unter einem Pfad neben dem Ticket', async () => {
    const { url, dispose } = urlFor(await file('pfad.html', '<p>'))
    expectNotFound(await frameResponse(environmentFiles, tickets, url.replace('/?v=1', '/pfad.html')))
    dispose()
  })

  it('liefert nichts, wenn die Datei inzwischen fehlt', async () => {
    const name = await file('geloescht.html', '<p>')
    const { url, dispose } = urlFor(name)
    await unlink(join(environment, name))
    expectNotFound(await frameResponse(environmentFiles, tickets, url))
    dispose()
  })

  it('liefert nichts für eine Datei über der Grenze', async () => {
    const name = await file('zu-gross.html', '')
    await truncate(join(environment, name), PREVIEW_HTML_BYTES + 1)
    const { url, dispose } = urlFor(name)
    expectNotFound(await frameResponse(environmentFiles, tickets, url))
    dispose()
  })

  it('liefert nur die aktuelle Version des Tickets', async () => {
    const { url, nextUrl, dispose } = urlFor(await file('version.html', '<p>v</p>'))
    const next = nextUrl()
    expectNotFound(await frameResponse(environmentFiles, tickets, url))
    expect(text(await frameResponse(environmentFiles, tickets, next))).toBe('<p>v</p>')
    dispose()
  })

  it('liefert eine Version nicht ohne Ende neu (location.reload in einer Schleife)', async () => {
    const { url, dispose } = urlFor(await file('schleife.html', '<p>s</p>'))
    for (let index = 0; index < LOADS_PER_VERSION.limit; index++) {
      expect((await frameResponse(environmentFiles, tickets, url, 0)).status).toBe(200)
    }
    expectNotFound(await frameResponse(environmentFiles, tickets, url, 0))
    dispose()
  })
})

describe('FRAME_CSP', () => {
  it('ist wörtlich die CSP aus dem Plan', async () => {
    const plan = await readFile(join(__dirname, '../../../../.scratch/dateien/specs/html-vorschau-plan.md'), 'utf8')
    expect(plan).toContain(`CSP der Antwort, wörtlich: \`${FRAME_CSP}\``)
    expect(FRAME_CSP).toBe(
      "sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'"
    )
  })
})

describe('handlePreviewScheme', () => {
  it('meldet das Schema an und beantwortet es mit frameResponse', async () => {
    const { url, dispose } = urlFor(await file('angemeldet.html', '<p>da</p>'))
    const unhandle = vi.fn()
    const handleScheme = vi.fn((_scheme: string, _handler: (url: string) => Promise<SchemeResponse>) => ({
      dispose: unhandle
    }))
    const handled = handlePreviewScheme({ handleScheme }, environmentFiles, tickets)
    expect(handleScheme).toHaveBeenCalledWith(PREVIEW_SCHEME, expect.any(Function))
    const response = await handleScheme.mock.calls[0]![1](url)
    expect(text(response)).toBe('<p>da</p>')
    handled.dispose()
    expect(unhandle).toHaveBeenCalled()
    dispose()
  })
})
