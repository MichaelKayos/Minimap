import { describe, expect, it } from 'vitest'
import {
  draftOf,
  emptyDraft,
  serverOf,
  serverSummary,
  withFolderServers,
  withServer,
  withoutServer
} from '@src/renderer/src/settings/ollama-servers'
import type { McpServer } from '@src/shared/local-agent/mcp-servers'

const docs: McpServer = { name: 'docs', transport: { type: 'http', url: 'http://127.0.0.1:3000/mcp' } }
const files: McpServer = {
  name: 'files',
  transport: { type: 'stdio', command: 'npx', args: ['-y', 'server-files', '.'], env: { TOKEN: 'a=b' } }
}

describe('MCP-Server im Eintrag Ollama (ollama-integration/11)', () => {
  it('macht aus einem Server einen Entwurf und zurück, Argumente und Variablen je Zeile', () => {
    expect(draftOf(files, 'all')).toEqual({
      name: 'files',
      scope: 'all',
      type: 'stdio',
      command: 'npx',
      args: '-y\nserver-files\n.',
      env: 'TOKEN=a=b',
      url: ''
    })
    expect(serverOf(draftOf(files, 'all'))).toEqual({ value: files })
    expect(serverOf(draftOf(docs, 'folder'))).toEqual({ value: docs })
  })

  it('lässt leere Zeilen weg und ohne Variablen kein env', () => {
    const draft = { ...emptyDraft('all'), name: 'x', command: 'node', args: 'a\n\n  b  \n', env: '\n' }
    expect(serverOf(draft)).toEqual({
      value: { name: 'x', transport: { type: 'stdio', command: 'node', args: ['a', '  b  '] } }
    })
  })

  it('weist einen ungültigen Entwurf mit Grund und dem falschen Feld ab', () => {
    const invalid = (field: string) => ({ reason: 'invalid', field })
    expect(serverOf({ ...emptyDraft('all'), name: 'x' })).toEqual(invalid('command'))
    expect(serverOf({ ...emptyDraft('all'), name: 'mit leer', command: 'node' })).toEqual(invalid('name'))
    expect(serverOf({ ...emptyDraft('all'), name: 'x', command: 'node', env: 'OHNE_WERT' })).toEqual(invalid('env'))
    expect(serverOf({ ...emptyDraft('all'), name: 'x', command: 'node', env: '1A=b' })).toEqual(invalid('env'))
    expect(serverOf({ ...emptyDraft('all'), name: 'x', command: 'node', args: 'a'.repeat(5000) })).toEqual(
      invalid('args')
    )
    expect(serverOf({ ...emptyDraft('all'), name: 'x', type: 'http', url: 'ftp://a' })).toEqual(invalid('url'))
  })

  it('fügt hinzu, ersetzt unter altem Namen und lehnt einen vergebenen Namen ab', () => {
    expect(withServer([docs], files)).toEqual({ value: [docs, files] })
    expect(withServer([docs, files], { ...docs, name: 'docs2' }, 'docs')).toEqual({
      value: [{ ...docs, name: 'docs2' }, files]
    })
    expect(withServer([docs, files], { ...files, name: 'docs' }, 'files')).toEqual({ reason: 'duplicate' })
    expect(withServer([docs], docs)).toEqual({ reason: 'duplicate' })
    expect(withoutServer([docs, files], 'docs')).toEqual([files])
  })

  it('setzt die Liste eines Ordners; eine leere fällt aus der Einstellung', () => {
    expect(withFolderServers({ '/a': [docs] }, '/b', [files])).toEqual({ '/a': [docs], '/b': [files] })
    expect(withFolderServers({ '/a': [docs], '/b': [files] }, '/a', [])).toEqual({ '/b': [files] })
  })

  it('fasst einen Server in einer Zeile zusammen', () => {
    expect(serverSummary(files)).toBe('npx -y server-files .')
    expect(serverSummary(docs)).toBe('http://127.0.0.1:3000/mcp')
  })
})
