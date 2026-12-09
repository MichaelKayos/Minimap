import { mkdir, mkdtemp, readFile, realpath, rm, truncate, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import { PREVIEW_HTML_BYTES, type FilePreview } from '../../../../src/shared/explorer'
import { frameUrl, PREVIEW_SCHEME } from '../../../../src/shared/preview-frame'
import { createPreviewTickets } from '../../../../src/main/explorer/preview-tickets'
import { FRAME_CSP, framed, frameResponse, handlePreviewScheme, readFrameDocument } from '../../../../src/main/explorer/preview-frame'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'

const tickets = createPreviewTickets()
let root: string
let environment: string

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-frame-')))
  environment = join(root, 'projekt')
  await mkdir(join(environment, 'docs'), { recursive: true })
  await writeFile(join(root, 'geheim.html'), '<p>geheim</p>')
})

afterAll(() => rm(root, { recursive: true, force: true }))

async function file(name: string, content: string): Promise<string> {
  await writeFile(join(environment, name), content)
  return name
}

/** Eine Adresse mit gültigem Ticket für diese Datei. */
function urlFor(entry: string): { url: string; dispose(): void } {
  const issued = tickets.issueTicket({ environmentPath: environment, slot: 'primary', entry })
  return { url: frameUrl(issued.ticket, 1), dispose: () => issued.dispose() }
}

async function expectNotFound(response: Response): Promise<void> {
  expect(response.status).toBe(404)
  expect((await response.arrayBuffer()).byteLength).toBe(0)
}

describe('readFrameDocument', () => {
  it('liefert die Bytes einer HTML-Datei', async () => {
    const name = await file('seite.html', '<h1>Hallo</h1>')
    expect(Buffer.from((await readFrameDocument(environmentFiles, environment, name)) ?? []).toString()).toBe('<h1>Hallo</h1>')
  })

  it('liest nichts über einen Verweis nach außen', async ({ skip }) => {
    if (!(await tryFileSymlink(join(root, 'geheim.html'), join(environment, 'raus.html')))) {
      skip('Dieses System erlaubt keinen Verweis auf eine Datei.')
    }
    expect(await readFrameDocument(environmentFiles, environment, 'raus.html')).toBeUndefined()
  })

  it.each([
    ['eine andere Art', async () => file('notiz.md', '# Notiz')],
    ['eine fehlende Datei', async () => 'fehlt.html'],
    ['einen Ordner', async () => {
      await mkdir(join(environment, 'ordner.html'), { recursive: true })
      return 'ordner.html'
    }],
    ['eine Datei über der Grenze', async () => {
      const name = await file('riesig.html', '')
      await truncate(join(environment, name), PREVIEW_HTML_BYTES + 1)
      return name
    }],
    ['einen Pfad hinaus', async () => '../geheim.html'],
    ['keinen Text als Eintrag', async () => 3 as unknown as string]
  ])('liefert nichts für %s', async (_case, entry) => {
    expect(await readFrameDocument(environmentFiles, environment, await entry())).toBeUndefined()
  })
})

describe('frameResponse', () => {
  it('liefert die Datei mit den Kopfzeilen der Spec', async () => {
    const name = await file('docs/index.html', '<script>1</script>')
    const { url, dispose } = urlFor(name)
    const response = await frameResponse(environmentFiles, tickets, url)
    dispose()
    expect(response.status).toBe(200)
    expect(Object.fromEntries(response.headers)).toEqual({
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': FRAME_CSP,
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
      'x-dns-prefetch-control': 'off'
    })
    expect(await response.text()).toBe('<script>1</script>')
  })

  it('liefert eine leere Datei leer', async () => {
    const { url, dispose } = urlFor(await file('leer.html', ''))
    const response = await frameResponse(environmentFiles, tickets, url)
    dispose()
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('')
  })

  it('liefert eine Datei mit Leerzeichen, Umlaut, # und ? im Namen', async () => {
    const { url, dispose } = urlFor(await file('Über uns #1?.html', '<p>ok</p>'))
    const response = await frameResponse(environmentFiles, tickets, url)
    dispose()
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('<p>ok</p>')
  })

  it('kennt kein unbekanntes Ticket', async () => {
    await expectNotFound(await frameResponse(environmentFiles, tickets, frameUrl('b'.repeat(64), 1)))
  })

  it('kennt kein beendetes Ticket', async () => {
    const { url, dispose } = urlFor(await file('beendet.html', '<p>'))
    dispose()
    await expectNotFound(await frameResponse(environmentFiles, tickets, url))
  })

  it('liefert nichts unter einem Pfad neben dem Ticket', async () => {
    const { url, dispose } = urlFor(await file('pfad.html', '<p>'))
    await expectNotFound(await frameResponse(environmentFiles, tickets, url.replace('/?v=1', '/pfad.html')))
    dispose()
  })

  it('liefert nichts, wenn die Datei inzwischen fehlt', async () => {
    const name = await file('geloescht.html', '<p>')
    const { url, dispose } = urlFor(name)
    await unlink(join(environment, name))
    await expectNotFound(await frameResponse(environmentFiles, tickets, url))
    dispose()
  })

  it('liefert nichts für eine Datei über der Grenze', async () => {
    const name = await file('zu-gross.html', '')
    await truncate(join(environment, name), PREVIEW_HTML_BYTES + 1)
    const { url, dispose } = urlFor(name)
    await expectNotFound(await frameResponse(environmentFiles, tickets, url))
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

describe('framed', () => {
  const url = frameUrl('c'.repeat(64), 2)
  const text: FilePreview = { kind: 'text', text: '<p>', truncated: false, hash: 'abc' }

  it('gibt Text die Adresse des Rahmens', () => {
    expect(framed(text, url)).toEqual({ ...text, frameUrl: url })
  })

  it.each<[string, FilePreview]>([
    ['Text, zu groß zum Rendern', { ...text, truncated: true, tooLargeToRender: true }],
    ['ein Bild', { kind: 'image', mimeType: 'image/png', data: new Uint8Array() }],
    ['keine Vorschau', { kind: 'none' }],
    ['nichts zu lesen', { kind: 'unavailable', reason: 'missing' }]
  ])('lässt %s, wie es ist', (_case, preview) => {
    expect(framed(preview, url)).toEqual(preview)
  })
})

describe('handlePreviewScheme', () => {
  it('meldet das Schema an und beantwortet es mit frameResponse', async () => {
    const { url, dispose } = urlFor(await file('angemeldet.html', '<p>da</p>'))
    const unhandle = vi.fn()
    const handleScheme = vi.fn((_scheme: string, _handler: (url: string) => Promise<Response>) => ({ dispose: unhandle }))
    const handled = handlePreviewScheme({ handleScheme }, environmentFiles, tickets)
    expect(handleScheme).toHaveBeenCalledWith(PREVIEW_SCHEME, expect.any(Function))
    const response = await handleScheme.mock.calls[0]![1](url)
    expect(await response.text()).toBe('<p>da</p>')
    handled.dispose()
    expect(unhandle).toHaveBeenCalled()
    dispose()
  })
})
