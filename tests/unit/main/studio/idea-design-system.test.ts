import { describe, expect, it, vi } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { IDEA_DESIGN_LIMIT_BYTES } from '@src/shared/studio/design-system'
import { tokenBlock } from '@src/shared/studio/token-block'
import { generateIdea } from '@src/main/studio-assistants'
import { ideaDesignSystem } from '@src/main/studio/idea-design-system'
import { carriesDesignBlock } from '@src/main/studio-assistants/idea-design'
import type { IdeaDesignSystem } from '@src/shared/studio/idea-design'
import { readDesignSystem } from '@src/main/studio/design-systems-read'
import { memoryFiles } from '@tests/fakes/memory-files'

const env = absolutePath('/projekt')
const id = 'ds-01m9ka00000000000a'
const other = 'ds-01m9ka00000000000b'
const folder = `.minimap/studio/design-systems/${id}`
const head = '---\nname: Kundenportal\ncolors:\n  accent: "#2f6fde"\n---\n'
const design = `${head}\n# Kundenportal\n\nEine Hauptaktion je Ansicht.\n`
/** Eine `DESIGN.md` mit genau `bytes` UTF-8-Bytes. */
const sized = (bytes: number) => head + 'x'.repeat(bytes - Buffer.byteLength(head, 'utf8'))

const system: IdeaDesignSystem = { id, design, css: ':root {\n  --ds-color-accent: #2f6fde;\n}\n', guidanceHash: 'h' }
const block = (designSystem = id, inner = '') => `<style data-design-system="${designSystem}">${inner}</style>`
const page = (styles: string) => `<!doctype html><html lang="de"><head><meta charset="utf-8">${styles}</head>
<body><button id="pay">Zahlen</button><script>pay.addEventListener('click', () => pay.textContent = 'Bezahlt')</script></body></html>`
const request = { idea: 'Mehrere Rechnungen auf einmal zahlen', research: false, designSystem: id }
const signal = new AbortController().signal

function reply(body: string) {
  const started = vi.fn<(input: TurnInput) => void>()
  const ports = {
    lease: async <T>(_: string, run: () => Promise<T>) => run(),
    promptText: catalogueTexts('en'),
    provider: {
      id: 'test',
      authStatus: async (): Promise<'signed-in'> => 'signed-in',
      turns: {
        async *startTurn(input: TurnInput): AsyncGenerator<TurnEvent> {
          started(input)
          yield { kind: 'session-bound', sessionId: input.session.id }
          yield { kind: 'result', decision: { kind: 'reply', body } }
        }
      }
    }
  }
  return { ports, started }
}

describe('Designsystem der Ideation lesen (design-systems/11, D12, D20)', () => {
  it('liest die eigene DESIGN.md mit den Tokens als tokens.css', async () => {
    const read = await ideaDesignSystem(memoryFiles({ [`${folder}/DESIGN.md`]: design }), env, id)
    expect(read).toMatchObject({ id, design })
    expect('css' in read && read.css).toContain('--ds-color-accent: #2f6fde;')
  })

  it('nennt den Hash der Leitlinien, die in den Prompt gehen, wie ihn die Liste der Designsysteme rechnet (D38)', async () => {
    const files = memoryFiles({ [`${folder}/DESIGN.md`]: design })
    const read = await ideaDesignSystem(files, env, id)
    const listed = await readDesignSystem(files, env, id)
    expect(listed?.guidanceHash).toEqual(expect.any(String))
    expect(read).toMatchObject({ guidanceHash: listed?.guidanceHash })
  })

  it('liest eine verknüpfte DESIGN.md an ihrem Ort', async () => {
    const files = memoryFiles({
      [`${folder}/link.json`]: JSON.stringify({ schema_version: 1, path: 'docs/DESIGN.md' }),
      'docs/DESIGN.md': design
    })
    expect(await ideaDesignSystem(files, env, id)).toMatchObject({ id, design })
  })

  it('genau 24 KB gehen in den Prompt, ein Byte mehr ist „Designsystem zu groß“', async () => {
    const at = (text: string) => ideaDesignSystem(memoryFiles({ [`${folder}/DESIGN.md`]: text }), env, id)
    expect(await at(sized(IDEA_DESIGN_LIMIT_BYTES))).toMatchObject({ id })
    expect(await at(sized(IDEA_DESIGN_LIMIT_BYTES + 1))).toEqual({ reason: 'design-system-too-large' })
    expect(await at(sized(600_000))).toEqual({ reason: 'design-system-too-large' })
  })

  it('ungültige Tokens oder ein fehlendes Designsystem erzeugen nichts', async () => {
    const invalid = memoryFiles({ [`${folder}/DESIGN.md`]: '---\nname: Ohne Farben\n---\n' })
    expect(await ideaDesignSystem(invalid, env, id)).toEqual({ reason: 'design-system-invalid' })
    expect(await ideaDesignSystem(memoryFiles({ [`${folder}/preview.html`]: '' }), env, id)).toEqual({
      reason: 'design-system-invalid'
    })
    expect(await ideaDesignSystem(memoryFiles({}), env, id)).toEqual({ reason: 'missing' })
  })
})

describe('Ausgabeprüfung der Ideation mit Designsystem (D19)', () => {
  it('lässt genau den einen Block des gewählten Designsystems zu', () => {
    expect(carriesDesignBlock(page(block()), system)).toBe(true)
    expect(carriesDesignBlock(page(block(id).replace('"', "'").replace('">', "'>")), system)).toBe(true)
    expect(carriesDesignBlock(page(''), system)).toBe(false)
    expect(carriesDesignBlock(page(block() + block()), system)).toBe(false)
    expect(carriesDesignBlock(page(block(other)), system)).toBe(false)
    expect(carriesDesignBlock(page('<style data-design-system>a{}</style>'), system)).toBe(false)
  })

  it('ohne Designsystem („Keins“) keinen Block; andere Stile bleiben erlaubt', () => {
    expect(carriesDesignBlock(page('<style>a { color: red }</style>'), undefined)).toBe(true)
    expect(carriesDesignBlock(page(block()), undefined)).toBe(false)
  })
})

describe('Entwurf mit Designsystem (D12, D16, D19)', () => {
  it('der Prompt enthält DESIGN.md, den Block und die Regel; die letzte Zeile bleibt die Idee', async () => {
    const { ports, started } = reply(page(block()))
    await generateIdea(ports, env, request, undefined, signal, system)
    const lines = started.mock.calls[0]![0].prompt.split('\n')
    expect(lines.at(-1)).toBe(JSON.stringify({ idea: request.idea }))
    expect(lines.at(-2)).toBe(JSON.stringify({ designSystem: design, tokenBlock: tokenBlock(id, system.css) }))
    expect(lines.join('\n')).toContain('Use only its --ds-* CSS custom properties')
    expect(lines.join('\n')).toContain('Include its tokenBlock exactly once')
  })

  it('ohne Designsystem verlangt der Prompt keinen Block', async () => {
    const { ports, started } = reply(page(''))
    await generateIdea(ports, env, { ...request, designSystem: null }, undefined, signal)
    const prompt = started.mock.calls[0]![0].prompt
    expect(prompt).toContain('Do not include a style element with a data-design-system attribute.')
    expect(prompt).not.toContain('tokenBlock')
  })

  it('setzt die Tokens in den Block, gleich welchen Inhalt die Antwort hatte', async () => {
    const { ports } = reply(page(block(id, '\n:root { --ds-color-accent: red; }\n')))
    const result = await generateIdea(ports, env, request, undefined, signal, system)
    expect(result).toEqual({ html: page(tokenBlock(id, system.css)) })
  })

  it.each([
    ['ohne Block', page('')],
    ['zwei Blöcke', page(block() + block())],
    ['Block eines anderen Designsystems', page(block(other))],
    ['url( im Block', page(block(id, ':root { --ds-x: url(https://example.org/a.png); }'))],
    ['@import im Block', page(block(id, '@import "x.css";'))]
  ])('weist eine Antwort ab: %s', async (_name, body) => {
    expect(await generateIdea(reply(body).ports, env, request, undefined, signal, system)).toEqual({
      reason: 'invalid'
    })
  })

  it('der Block zählt nicht zur Grenze von 40000 Bytes', async () => {
    const filler = 'ö'.repeat(19000)
    const css = `:root {\n  --ds-color-accent: #2f6fde; /* ${'a'.repeat(4000)} */\n}\n`
    const body = page(tokenBlock(id, css)).replace('Zahlen', filler)
    expect(Buffer.byteLength(body, 'utf8')).toBeGreaterThan(40000)
    expect(await generateIdea(reply(body).ports, env, request, undefined, signal, { ...system, css })).toEqual({
      html: body
    })
  })
})
