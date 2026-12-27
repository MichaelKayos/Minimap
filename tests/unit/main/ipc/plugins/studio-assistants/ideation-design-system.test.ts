import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeIdeation } from '@src/main/ipc/plugins/studio-assistants/ideation'
import { ConnectionScope } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { ideation } from '@src/shared/contract/ideation'
import { chosenLinkFor } from '@src/main/studio/design-system-links'
import { ideaGuidanceHash } from '@src/main/studio-assistants'
import { readDesignSystem } from '@src/main/studio/design-systems-read'
import { IDEA_DESIGN_LIMIT_BYTES } from '@src/shared/studio/design-system'
import { tokensCss } from '@src/shared/studio/design-tokens'
import { tokenBlock } from '@src/shared/studio/token-block'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const id = 'ds-01m9ka00000000000a'
const head = '---\nname: Kundenportal\ncolors:\n  accent: "#2f6fde"\n---\n'
const design = `${head}\nEine Hauptaktion je Ansicht.\n`
const css = tokensCss({
  name: 'Kundenportal',
  colors: { accent: '#2f6fde' },
  typography: {},
  spacing: {},
  rounded: {},
  components: undefined
})
const idea = 'Mehrere Rechnungen auf einmal zahlen'
const body = (label: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><style data-design-system="${id}"></style></head><body><button id="pay">${label}</button><script>pay.onclick=()=>pay.textContent="Bezahlt"</script></body></html>`

describe('Ideation mit Designsystem über die Route (design-systems/11, D12, D19)', () => {
  let root: AbsolutePath
  beforeEach(async () => {
    root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-ideation-ds-'))))
    await mkdir(join(root, '.minimap/studio/design-systems', id), { recursive: true })
    await writeDesign(design)
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })
  const writeDesign = (text: string) => writeFile(join(root, '.minimap/studio/design-systems', id, 'DESIGN.md'), text)

  function setup() {
    const page = fakePage(7)
    const scope = new ConnectionScope(vi.fn())
    const dialog = vi.fn(async () => 1)
    const prompts: string[] = []
    const { call } = routeHarness<Page>((router) =>
      routeIdeation(router, {
        registry: { environmentOf: () => ({ path: root, name: 'Test' }) },
        scopeOf: () => scope,
        files: environmentFiles,
        lease: async (_, action) => action(),
        promptText: catalogueTexts('en'),
        dialog: { message: dialog },
        provider: {
          id: 'local',
          authStatus: async () => 'signed-in',
          turns: {
            async *startTurn(input: TurnInput) {
              prompts.push(input.prompt)
              yield { kind: 'session-bound', sessionId: input.session.id }
              yield { kind: 'result', decision: { kind: 'reply', body: body(`Zahlen ${prompts.length}`) } }
            }
          }
        }
      })
    )
    async function generate(fields: { designSystem: string | null; parent?: string; feedback?: string }) {
      const job = await call(ideation.start, { idea, research: false, ...fields }, page)
      if ('reason' in job) return job
      return call(ideation.generate, job, page)
    }
    return { generate, dialog, prompts }
  }

  it('die Fassung trägt das Designsystem und den Block mit den gültigen Tokens', async () => {
    const { generate, prompts } = setup()
    const version = await generate({ designSystem: id })
    if ('reason' in version) throw new Error(version.reason)
    expect(version.designSystem).toBe(id)
    expect(prompts[0]).toContain(JSON.stringify({ designSystem: design, tokenBlock: tokenBlock(id, css) }))
    const html = await readFile(join(root, version.path), 'utf8')
    expect(html).toContain(tokenBlock(id, css))
    const stored = JSON.parse(await readFile(join(root, version.path.replace('index.html', 'version.json')), 'utf8'))
    expect(stored.version).toMatchObject({ designSystem: id })
  })

  it('die Fassung merkt den Hash der Leitlinien aus dem Prompt; die Verknüpfung steht damit auf aktuell (D38)', async () => {
    const { generate } = setup()
    const current = async () => (await readDesignSystem(environmentFiles, root, id))?.guidanceHash
    const before = await current()
    const version = await generate({ designSystem: id })
    if ('reason' in version) throw new Error(version.reason)
    const source = { kind: 'file' as const, path: version.path }
    expect(await chosenLinkFor(environmentFiles, root, source, id, ideaGuidanceHash)).toEqual({
      link: { id, guidanceHash: before }
    })
    // Ändert sich das Designsystem danach, bleibt der Hash von damals: Dann ist „Designsystem geändert“ richtig.
    await writeDesign(`${design}\nSpäter geändert.\n`)
    expect(await current()).not.toBe(before)
    expect(await chosenLinkFor(environmentFiles, root, source, id, ideaGuidanceHash)).toEqual({
      link: { id, guidanceHash: before }
    })
  })

  it('eine Rückmeldung liest die Ausgangsfassung samt Block und behält ihr Designsystem', async () => {
    const { generate } = setup()
    const first = await generate({ designSystem: id })
    if ('reason' in first) throw new Error(first.reason)
    const next = await generate({ designSystem: id, parent: first.id, feedback: 'Summe zeigen' })
    expect(next).toMatchObject({ parent: first.id, designSystem: id })
  })

  it('„Keins“ verlangt keinen Block und weist einen ab', async () => {
    const { generate, prompts } = setup()
    expect(await generate({ designSystem: null })).toEqual({ reason: 'invalid' })
    expect(prompts[0]).not.toContain('tokenBlock')
  })

  it('genau 24 KB gehen, ein Byte mehr fragt nicht erst nach Freigabe (D12)', async () => {
    const { generate, dialog } = setup()
    await writeDesign(head + 'x'.repeat(IDEA_DESIGN_LIMIT_BYTES + 1 - Buffer.byteLength(head)))
    expect(await generate({ designSystem: id })).toEqual({ reason: 'design-system-too-large' })
    expect(dialog).not.toHaveBeenCalled()
    await writeDesign(head + 'x'.repeat(IDEA_DESIGN_LIMIT_BYTES - Buffer.byteLength(head)))
    expect(await generate({ designSystem: id })).toMatchObject({ designSystem: id })
  })

  it('ungültige Tokens oder ein fehlendes Designsystem erzeugen nichts', async () => {
    const { generate } = setup()
    expect(await generate({ designSystem: 'ds-01m9kz00000000000a' })).toEqual({ reason: 'missing' })
    await writeDesign('---\nname: Ohne Farben\n---\n')
    expect(await generate({ designSystem: id })).toEqual({ reason: 'design-system-invalid' })
  })
})
