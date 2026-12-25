import { describe, expect, it } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { mainPlugins } from '@src/main/ipc/plugins'
import { testGitMain } from './test-git-main'

describe('Haupt-Teil der Diagramme (agent-driven-interactions/74)', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain()).map(({ plugin }) => plugin.id)).toContain('diagrams')
  })
})
