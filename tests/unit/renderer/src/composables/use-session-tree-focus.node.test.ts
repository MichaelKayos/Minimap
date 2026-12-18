import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, ref, shallowRef } from 'vue'
import type { Session } from '@src/shared/session'
import { visibleRows, type TreeNode } from '@src/renderer/src/sessions/session-tree'
import { useSessionTreeFocus } from '@src/renderer/src/composables/use-session-tree-focus'
import { build, session } from '@tests/unit/renderer/src/sessions/session-tree.testutil'

/** Eine Session unter „n beendet“ unter ihrer Eltern-Session. */
const nodes = build({
  sessions: [session('eltern'), session('kind', { startedFrom: 'eltern', status: 'ended' } as never), session('frei')]
}) as unknown as TreeNode<Session>[]

// Ändert sich der Baum, fragt der Fokus, wo er gerade steht: hier nirgends.
beforeEach(() => vi.stubGlobal('document', { activeElement: null }))
afterEach(() => vi.unstubAllGlobals())

function setup(currentId?: string) {
  const collapsed = ref<ReadonlySet<string>>(new Set(['s:eltern']))
  const openFolds = ref(new Set<string>())
  const tree = computed(() => nodes)
  const rows = computed(() => visibleRows(tree.value, { collapsed: collapsed.value, openFolds: openFolds.value }))
  const focus = effectScope().run(() =>
    useSessionTreeFocus({
      tree: shallowRef(null),
      nodes: tree,
      folds: { rows, collapsed, openFolds },
      currentId: () => currentId,
      scheduleTip: vi.fn()
    })
  )!
  return { focus, collapsed, openFolds, rows }
}

describe('useSessionTreeFocus: wandernder Tabindex im Session-Baum (infrastructure/24)', () => {
  it('steht auf der zuletzt fokussierten Zeile, sonst auf der aktuellen Session, sonst auf der ersten', () => {
    const first = setup().focus
    expect(first.activeKey.value).toBe(setup().rows.value[0]!.node.key)
    const { focus } = setup('frei')
    expect(focus.activeKey.value).toBe('s:frei')
    focus.focusKey.value = 's:eltern'
    expect(focus.activeKey.value).toBe('s:eltern')
    focus.focusKey.value = 's:weg'
    expect(focus.activeKey.value).toBe('s:frei')
  })

  it('deckt eine Session unter zugeklappten Zeilen auf und nimmt sie als Tabindex', async () => {
    const { focus, collapsed, rows } = setup()
    const kind = 's:kind'
    expect(rows.value.some(({ node }) => node.key === kind)).toBe(false)
    await focus.reveal('kind' as Session['id'])
    expect(collapsed.value.has('s:eltern')).toBe(false)
    expect(rows.value.some(({ node }) => node.key === kind)).toBe(true)
    expect(focus.focusKey.value).toBe(kind)
  })

  it('zieht bei einer neuen ID Fokus und Zugeklapptes mit um', () => {
    const { focus, collapsed } = setup()
    focus.focusKey.value = 's:eltern'
    focus.carry(new Map([['s:eltern', 's:neu']]))
    expect([...collapsed.value]).toEqual(['s:neu'])
    expect(focus.focusKey.value).toBe('s:neu')
  })
})
