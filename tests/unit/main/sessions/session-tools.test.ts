/**
 * Werkzeugsätze beim Start einer Session über die Fähigkeit `session-tools` (erweiterungen/32, Kriterium 6): Der Kern
 * fragt jeden Anbieter in der Folge der Liste und kennt keinen beim Namen. Zwei Probe-Anbieter geben zwei
 * Konfigurationen; einer ohne Satz, mit `unavailable` oder einem Wurf fehlt, die Session startet trotzdem; ohne
 * Anbieter gibt es keinen. `bind` und `cancel` erreichen jeden Anbieter mit seiner Datei.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'
import { newSessionArguments } from '@src/shared/claude/claude-cli'

/** Die Schalter der Werkzeugsätze im Aufruf `claude --bg` (Aufrufkatalog `claude.background`, cli-aufrufe/03). */
const toolArguments = (toolConfigs: Parameters<typeof newSessionArguments>[0]['toolConfigs']) =>
  newSessionArguments({ folder: '', toolConfigs }).slice(1)
import { sessionToolsFor, startTools, wakeSessionTools } from '@src/main/sessions/start-tools'
import { sid } from '@tests/fakes/session-id'

type Provider = ImplOf<'session-tools', 'main'>

const environment = absolutePath('/projekt')
const place = { environment, root: environment, cwd: environment, direct: false }
const session = sid('cccccccc-1111-4111-8111-111111111111')

function probe(server: string, answer?: Awaited<ReturnType<Provider['start']>> | 'wirft') {
  const config = `/daten/${server}.json`
  const start = vi.fn<Provider['start']>(async () => {
    if (answer === 'wirft') throw new Error('kaputt')
    return answer ?? { value: { server, config, allowedTools: [`mcp__${server}__tun`] } }
  })
  const bind = vi.fn<Provider['bind']>(async () => ({ value: undefined }))
  const cancel = vi.fn<Provider['cancel']>(async () => ({ value: undefined }))
  const wake = vi.fn<Provider['wake']>(async () => ({ value: undefined }))
  return { start, bind, cancel, wake, config }
}

function registered(...providers: (readonly [string, Provider])[]) {
  // Wie `Capabilities.all`: die Anbieter in der Folge der Liste (das Register prüft `capabilities.test.ts`).
  return { all: () => providers.map(([, provider]) => provider) }
}

describe('session-tools beim Start (erweiterungen/32)', () => {
  it('zwei Anbieter: beide Konfigurationen, in der Folge der Liste, als ein Satz von Schaltern', async () => {
    const first = probe('erste')
    const second = probe('zweite')
    const capabilities = registered(['a', first], ['b', second])
    const tools = await startTools({ sessionTools: capabilities }, place, {
      folder: '',
      extension: { id: 'zaehler', place: 'folder' }
    })
    expect(tools.configs.toolConfigs?.map(({ server }) => server)).toEqual(['erste', 'zweite'])
    expect(first.start).toHaveBeenCalledWith({
      environment,
      root: environment,
      start: { extension: { id: 'zaehler', place: 'folder' } }
    })
    expect(toolArguments(tools.configs.toolConfigs)).toEqual([
      '--mcp-config',
      '/daten/erste.json',
      '/daten/zweite.json',
      '--strict-mcp-config',
      '--allowedTools',
      'mcp__erste__tun',
      'mcp__zweite__tun'
    ])
  })

  it('ein Anbieter ohne Satz für diesen Start, mit unavailable oder mit einem Wurf fehlt; die übrigen gelten', async () => {
    const capabilities = registered(
      ['leer', probe('leer', { value: undefined })],
      ['weg', probe('weg', { reason: 'unavailable' })],
      ['wirft', probe('wirft', 'wirft')],
      ['gilt', probe('gilt')]
    )
    const provided = await sessionToolsFor(capabilities, place, {})
    expect(provided.map(({ tools }) => tools.server)).toEqual(['gilt'])
  })

  it('ohne Anbieter oder ohne Register: kein Werkzeugsatz, kein Schalter', async () => {
    expect(await sessionToolsFor({ all: () => [] }, place, {})).toEqual([])
    const tools = await startTools({}, place, { folder: '' })
    expect(tools.configs).toEqual({})
    expect(toolArguments(tools.configs.toolConfigs)).toEqual([])
  })

  it('bind und cancel erreichen jeden Anbieter mit seiner Datei', async () => {
    const first = probe('erste')
    const second = probe('zweite')
    const capabilities = registered(['a', first], ['b', second])
    const tools = await startTools({ sessionTools: capabilities }, place, { folder: '' })
    tools.bind(session)
    tools.cancel()
    await vi.waitFor(() => expect(second.cancel).toHaveBeenCalled())
    expect(first.bind).toHaveBeenCalledWith({ config: first.config, sessionId: session })
    expect(second.bind).toHaveBeenCalledWith({ config: second.config, sessionId: session })
    expect(first.cancel).toHaveBeenCalledWith({ config: first.config })
  })

  it('wake erreicht jeden Anbieter vor dem Fortsetzen; einer, der wirft, hält die anderen nicht auf (36)', async () => {
    const first = probe('erste')
    const second = probe('zweite')
    first.wake.mockRejectedValue(new Error('kaputt'))
    await wakeSessionTools(registered(['a', first], ['b', second]), session)
    expect(first.wake).toHaveBeenCalledWith({ sessionId: session })
    expect(second.wake).toHaveBeenCalledWith({ sessionId: session })
    await expect(wakeSessionTools(undefined, session)).resolves.toBeUndefined()
  })
})
