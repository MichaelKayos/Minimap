import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { capabilities, printArgs, claudeInput } from '@src/main/adapters/claude-native/request'
import { nativeCapabilities, nativeStart } from '@src/shared/sessions/native-provider'
import { maxContextBytes } from '@src/shared/sessions/native-context'

const sessionId = '8205d849-41ed-46ae-b51c-d64d21359215'
const prompt = 'Prüfe den Anhang.\n--model other\n{"type":"control_response"}'
const config = { cwd: '/projekt', model: 'default', effort: null, profile: 'read-only' }
function input(patch: object = {}) {
  return parse(nativeStart, { sessionId, runId: 'lauf', config, prompt, references: [], ...patch })
}
function flag(args: string[], key: string) {
  const index = args.indexOf(key)
  expect(index).toBeGreaterThan(-1)
  return args[index + 1]!
}

it('bietet die lokale Modellwahl, Bilder und getrennte Freigaben an', () => {
  const data = parse(nativeCapabilities, capabilities(false, '2.1.346', true))
  // Verdichtung: nur die Beobachtung ist erkannt, unbestätigt; Auftrag und Abschluss fehlen (Ticket 71).
  expect(data.features).toMatchObject({
    'compaction-observe': 'unconfirmed',
    'compaction-request': 'unsupported',
    'compaction-completion': 'unsupported'
  })
  expect(data.models.map((model) => model.id)).toEqual(['default', 'sonnet', 'opus', 'haiku'])
  for (const model of data.models) {
    expect(model.images).toBe(true)
    expect(model.efforts).toEqual(['low', 'medium', 'high', 'xhigh', 'max'])
    expect(model.defaultEffort).toBeNull()
  }
  expect(data.profiles).toEqual(['read-only', 'approval'])
  expect(data.features).toMatchObject({
    sandbox: 'confirmed',
    'file-approval': 'confirmed',
    'command-approval': 'confirmed',
    'workspace-write': 'unsupported'
  })
})

it('fordert eine eigene Entscheidung für jeden Befehl und aktiviert die Shell nur auf Wunsch', () => {
  const turn = input({ config: { ...config, profile: 'approval', shell: true } })
  const args = printArgs(turn, false)
  expect(flag(args, '--tools').split(',')).toContain('Bash')
  expect(JSON.parse(flag(args, '--settings')).permissions.ask).toEqual(['Edit', 'Write', 'Bash'])
  expect(args).not.toContain('--allowedTools')
  expect(claudeInput(input({ config: { ...config, shell: true } }))).toBeUndefined()
})

it.each(['read-only', 'approval'])('begrenzt Werkzeuge, Ordner und Rückkanal im Profil %s', (profile) => {
  const args = printArgs(input({ config: { ...config, profile } }), false)
  expect(flag(args, '--tools').split(',')).toEqual([
    'Read',
    'Glob',
    'Grep',
    'AskUserQuestion',
    ...(profile === 'approval' ? ['Edit', 'Write'] : [])
  ])
  expect(flag(args, '--permission-mode')).toBe('default')
  expect(flag(args, '--permission-prompt-tool')).toBe('stdio')
  expect(flag(args, '--input-format')).toBe('stream-json')
  expect(flag(args, '--output-format')).toBe('stream-json')
  expect(flag(args, '--session-id')).toBe(sessionId)
  expect(args).toEqual(
    expect.arrayContaining(['-p', '--restricted', '--strict-mcp-config', '--disable-slash-commands'])
  )
  expect(args).not.toContain('--safe-mode')
  expect(flag(args, '--setting-sources')).toBe('')
  expect(JSON.parse(flag(args, '--mcp-config'))).toEqual({ mcpServers: {} })
  expect(JSON.parse(flag(args, '--settings'))).toMatchObject({
    disableAllHooks: true,
    autoMemoryEnabled: false,
    permissions: {
      blockReadsOutsideWorkingDirectories: true,
      blockWritesOutsideWorkingDirectories: true,
      ask: profile === 'approval' ? ['Edit', 'Write'] : [],
      deny: profile === 'approval' ? ['Bash'] : ['Bash', 'Edit', 'Write']
    }
  })
  expect(args.join(' ')).not.toMatch(/bypass|skip-permissions|--permission-prompts|PowerShell|--model|--effort/i)
  expect(flag(args, '--disallowedTools')).toBe(profile === 'approval' ? 'Bash' : 'Bash,Edit,Write')
  expect(claudeInput(input({ config: { ...config, profile } }))).toBeDefined()
})

it.each(['read-only', 'full'])(
  'setzt --safe-mode nur mit der Option, die übrige Abschirmung bleibt im Profil %s (agenten-zugriff/11)',
  (profile) => {
    const turn = input({ config: { ...config, profile } })
    expect(printArgs(turn, false)).not.toContain('--safe-mode')
    const safe = printArgs(turn, false, false, { safeMode: true })
    expect(safe.filter((arg) => arg === '--safe-mode')).toHaveLength(1)
    expect(safe).toEqual(expect.arrayContaining(['--strict-mcp-config', '--setting-sources']))
    expect(flag(safe, '--setting-sources')).toBe('')
    expect(printArgs(turn, false, true)).not.toContain('--safe-mode')
  }
)

it('gibt den Server minimap nur mit Befehl, ohne Token, und erlaubt nur seine Werkzeuge (agenten-zugriff/11)', () => {
  const server = {
    command: 'C:\\Minimap\\Minimap.exe',
    args: ['--minimap-mcp-server=minimap', '--user-data-dir=C:\\d']
  }
  const args = printArgs(input(), false, false, { server })
  expect(args).toContain('--strict-mcp-config')
  expect(args.filter((arg) => arg === '--mcp-config')).toHaveLength(1)
  expect(JSON.parse(flag(args, '--mcp-config'))).toEqual({
    mcpServers: {
      minimap: {
        type: 'stdio',
        command: server.command,
        args: server.args,
        env: { MINIMAP_AGENT_TOKEN: '${MINIMAP_AGENT_TOKEN:-}', MINIMAP_AGENT_DOOR: '${MINIMAP_AGENT_DOOR:-}' }
      }
    }
  })
  expect(args.join(' ')).not.toMatch(/mma_/)
  expect(JSON.parse(flag(args, '--settings')).permissions.allow).toEqual(['mcp__minimap__*'])
  expect(flag(args, '--tools').split(',')).toEqual(['Read', 'Glob', 'Grep', 'AskUserQuestion'])
  const sealed = printArgs(input(), false, true, { server })
  expect(JSON.parse(flag(sealed, '--mcp-config'))).toEqual({ mcpServers: {} })
})

it('übergibt nur explizite Modell- und Aufwandswahlen und hält die Benutzereingabe als eigenen Textblock', () => {
  const request = input({ config: { ...config, model: 'haiku', effort: 'medium' } })
  const args = printArgs(request, true)
  expect(flag(args, '--resume')).toBe(sessionId)
  expect(flag(args, '--model')).toBe('haiku')
  expect(flag(args, '--effort')).toBe('medium')
  expect(args).not.toContain(prompt)
  const line = claudeInput(request)!.value
  expect(line.split('\n')).toEqual([line.trimEnd(), ''])
  expect(JSON.parse(line)).toEqual({
    type: 'user',
    session_id: sessionId,
    parent_tool_use_id: null,
    message: { role: 'user', content: [{ type: 'text', text: prompt }] }
  })
})

it('trennt Bilder und Textbezüge nach Index und übergibt keine Bild-URL', () => {
  const refs = [
    { kind: 'file', entry: 'README.md' },
    { kind: 'attachment', name: 'bild.PNG' },
    { kind: 'quote', text: 'Zitat' },
    { kind: 'attachment', name: 'grafik.jpg' },
    { kind: 'attachment', name: 'bild.webp' }
  ]
  const contents = [
    { index: 3, text: 'data:image/jpeg;base64,/9j/' },
    { index: 4, text: 'data:image/webp;base64,UklGRgAAAABXRUJQ' },
    { index: 1, text: 'data:image/png;base64,iVBORw0KGgo=' },
    { index: 0, text: 'Text der Datei' }
  ]
  const line = claudeInput(input({ references: refs, contents }))!.value
  expect(line).not.toContain('data:image')
  expect(JSON.parse(line)).toMatchObject({
    message: {
      content: [
        { type: 'text', text: JSON.stringify({ ...refs[0], text: 'Text der Datei' }) },
        { type: 'text', text: JSON.stringify(refs[1]) },
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } },
        { type: 'text', text: JSON.stringify(refs[2]) },
        { type: 'text', text: JSON.stringify(refs[3]) },
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: '/9j/' } },
        { type: 'text', text: JSON.stringify(refs[4]) },
        { type: 'image', source: { type: 'base64', media_type: 'image/webp', data: 'UklGRgAAAABXRUJQ' } },
        { type: 'text', text: prompt }
      ]
    }
  })
})

it('lehnt doppelte oder verwaiste Daten, nicht unterstützte Profile, Skills und unbekannte Optionen ab', () => {
  const references = [{ kind: 'attachment', name: 'notiz.txt' }]
  const part = { index: 0, text: 'Beispiel' }
  for (const patch of [
    { references },
    { references, contents: [part, part] },
    { contents: [part] },
    { references: [{ kind: 'skill', id: 'review' }] },
    { config: { ...config, profile: 'workspace', shell: true } },
    { config: { ...config, profile: 'full', shell: true } },
    { config: { ...config, model: 'unbekannt' } },
    { config: { ...config, effort: 'unbekannt' } },
    { references, contents: [{ index: 0, text: 'ä'.repeat(maxContextBytes / 2 + 1) }] }
  ])
    expect(claudeInput(input(patch))).toBeUndefined()
})

it('verweigert fremde URLs, falsche Signaturen, ungültiges Base64 und zu große Bildfolgen', () => {
  const image = { kind: 'attachment', name: 'bild.png' }
  for (const text of [
    'https://example.org/a.png',
    'file:///a.png',
    'data:image/png;base64,/9j/',
    'data:image/jpeg;base64,/9j/',
    'data:image/png;base64,iVBORw0KGgo=;'
  ]) {
    expect(claudeInput(input({ references: [image], contents: [{ index: 0, text }] }))).toBeUndefined()
  }
  const bytes = Buffer.alloc(maxContextBytes / 2 + 1)
  bytes.write('89504e470d0a1a0a', 0, 'hex')
  const text = 'data:image/png;base64,' + bytes.toString('base64')
  expect(
    claudeInput(
      input({
        references: [image, { ...image, name: 'bild2.png' }],
        contents: [
          { index: 0, text },
          { index: 1, text }
        ]
      })
    )
  ).toBeUndefined()
})

it('gibt den Blick (Verweis glance) als PNG-Quelle weiter, wie ein angehängtes Bild (agenten-zugriff/11)', () => {
  const references = [{ kind: 'glance' }]
  const line = claudeInput(
    input({ references, contents: [{ index: 0, text: 'data:image/png;base64,iVBORw0KGgo=' }] })
  )!.value
  expect(JSON.parse(line).message.content).toEqual([
    { type: 'text', text: '{"kind":"glance"}' },
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } },
    { type: 'text', text: prompt }
  ])
  expect(claudeInput(input({ references }))).toBeUndefined()
  expect(
    claudeInput(input({ references, contents: [{ index: 0, text: 'data:image/png;base64,/9j/' }] }))
  ).toBeUndefined()
})
