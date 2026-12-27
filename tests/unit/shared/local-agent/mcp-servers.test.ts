import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { mcpServer, mcpServersFor } from '@src/shared/local-agent/mcp-servers'

const http = (name: string, url = 'http://127.0.0.1:3000/mcp') => ({ name, transport: { type: 'http' as const, url } })
const stdio = (name: string) => ({ name, transport: { type: 'stdio' as const, command: 'node', args: ['s.js'] } })

describe('MCP-Server aus Minimaps Einstellungen (ollama-integration/11, G12)', () => {
  it('nimmt stdio mit Befehl und Argumenten und HTTP mit http oder https an', () => {
    expect(v.is(mcpServer, stdio('files'))).toBe(true)
    expect(v.is(mcpServer, http('docs', 'https://example.org/mcp'))).toBe(true)
    expect(v.is(mcpServer, { ...stdio('files'), transport: { type: 'stdio', command: '', args: [] } })).toBe(false)
    expect(v.is(mcpServer, http('docs', 'file:///etc/passwd'))).toBe(false)
    expect(v.is(mcpServer, http('docs', 'kein url'))).toBe(false)
  })

  it('erlaubt nur Namen aus Buchstaben, Ziffern, - und _, damit Werkzeugnamen gültig bleiben', () => {
    expect(v.is(mcpServer, http('my-docs_2'))).toBe(true)
    for (const name of ['', 'mit leer', 'a/b', 'a__b', 'x'.repeat(33)])
      expect(v.is(mcpServer, http(name)), name).toBe(false)
  })

  it('nimmt für einen Ordner seine eigenen Server vor denen für alle Ordner, gleicher Name verdeckt', () => {
    const values = {
      ollamaMcpServers: [http('docs'), stdio('files')],
      ollamaFolderMcpServers: { '/repo': [stdio('docs')], '/other': [http('other')] }
    }
    expect(mcpServersFor(values, '/repo')).toEqual([stdio('docs'), stdio('files')])
    expect(mcpServersFor(values, '/elsewhere')).toEqual([http('docs'), stdio('files')])
  })

  it('gilt für einen Worktree im Ordner wie für den Ordner, der nächste Ordner zuerst', () => {
    const values = {
      ollamaMcpServers: [],
      ollamaFolderMcpServers: { '/repo': [http('outer')], '/repo/.claude/worktrees/a': [http('inner')] }
    }
    expect(mcpServersFor(values, '/repo/.claude/worktrees/a')).toEqual([http('inner')])
    expect(mcpServersFor(values, '/repo/sub')).toEqual([http('outer')])
    expect(mcpServersFor(values, '/repository')).toEqual([])
    expect(mcpServersFor({ ...values, ollamaFolderMcpServers: { 'C:\\repo': [http('win')] } }, 'C:\\repo\\wt')).toEqual(
      [http('win')]
    )
  })

  it('gilt für einen Worktree am Ort ab Werk neben dem Ordner (`<Ordner>.worktrees/<Name>`) wie für den Ordner', () => {
    const values = { ollamaMcpServers: [], ollamaFolderMcpServers: { '/repo': [http('repo')] } }
    expect(mcpServersFor(values, '/repo.worktrees/feature')).toEqual([http('repo')])
    expect(mcpServersFor(values, '/repo.worktrees/feature/sub')).toEqual([http('repo')])
    expect(mcpServersFor(values, '/repo.worktrees')).toEqual([])
    expect(mcpServersFor(values, '/repo.other/feature')).toEqual([])
    const win = { ollamaMcpServers: [], ollamaFolderMcpServers: { 'C:\\repo\\': [http('win')] } }
    expect(mcpServersFor(win, 'C:\\repo.worktrees\\feature')).toEqual([http('win')])
    // Ein eigener Eintrag des Worktrees geht vor.
    const both = {
      ...values,
      ollamaFolderMcpServers: { ...values.ollamaFolderMcpServers, '/repo.worktrees/a': [http('a')] }
    }
    expect(mcpServersFor(both, '/repo.worktrees/a')).toEqual([http('a')])
  })

  it('nennt einen Namen doppelt nur einmal, der erste gilt', () => {
    expect(mcpServersFor({ ollamaMcpServers: [http('a'), stdio('a')], ollamaFolderMcpServers: {} }, '/x')).toEqual([
      http('a')
    ])
  })
})
