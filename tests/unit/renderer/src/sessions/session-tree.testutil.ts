import { entryPath } from '@src/shared/brands'
import { sessionTree, type TreeInput, type TreeNode, type TreeSession } from '@src/renderer/src/sessions/session-tree'
import { sid, sids } from '@tests/fakes/session-id'

// Gemeinsamer Aufbau der Tests des Session-Baums (session-tree*.test.ts).

export const NOW = 1_000_000_000_000

export type TestSession = TreeSession & { startedFrom?: string; title?: string }

export const session = (id: string, extra: Partial<TestSession> = {}): TestSession =>
  ({ id: sid(id), status: 'free', archived: false, lastActivity: NOW, ...extra }) as TestSession

export const ticket = (number: string, feature: string, sessions: string[], title = `Titel ${number}`) => ({
  path: entryPath(`tickets/${feature}/${number}.md`),
  feature,
  number,
  title,
  sessions: sids(...sessions)
})

const titleOf = (s: TestSession): string => s.title ?? `Session ${s.id}`

export const build = (input: Partial<TreeInput<TestSession>>): TreeNode<TestSession>[] =>
  sessionTree<TestSession>(
    { sessions: [], tickets: [], features: [], titleOf, now: NOW, ...input },
    {
      loose: 'Ohne Ticket',
      hosted: 'In anderer App',
      terminals: 'Terminals'
    }
  )

/** Eine kompakte Darstellung: Art und Schlüssel, eingerückt nach Ebene. */
export const outline = (nodes: readonly TreeNode<TestSession>[], depth = 0): string[] =>
  nodes.flatMap((node) => [`${'  '.repeat(depth)}${node.kind}:${node.key}`, ...outline(node.children, depth + 1)])

export const sessionKeys = (nodes: readonly TreeNode<TestSession>[]): string[] =>
  nodes.flatMap((node) => [...(node.kind === 'session' ? [node.key] : []), ...sessionKeys(node.children)])

export const find = (nodes: readonly TreeNode<TestSession>[], key: string): TreeNode<TestSession> | undefined => {
  for (const node of nodes) {
    if (node.key === key) return node
    const below = find(node.children, key)
    if (below) return below
  }
  return undefined
}

export const features = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Beta' }
]
