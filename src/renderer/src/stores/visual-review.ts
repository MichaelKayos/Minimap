import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import { isFullHash } from '../../../shared/git/history'
import type { ReviewSelection } from '../../../shared/workflow/return-history'
import { withOpenLines } from '../composables/use-ticket-changes'
import { withoutReviewArtifacts } from '../../../shared/git/review-artifacts'
import { studioTarget } from '../../../shared/workflow/repeat-check'
import { api } from '../app/api'
import { compareFrames, decodeFrame, visualAnchor, visualTarget, type VisualFrame } from '../workflow/visual-review'
import { useBrowserMarkingStore } from './browser-marking'
import { useBrowserTabsStore } from './browser-tabs'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useCapabilitiesStore } from './capabilities'
import { useEnvironmentStore } from './environment'
import { addressOf } from '../../../shared/browser'

interface Target {
  selection: ReviewSelection
  revision: string
  ticket: Ticket
  index: number
  path: string
  hash: string
  head: string
  view: string
  designTab: string
  checkTab: string
  address: string
}
/** `unavailable`: Kein Anbieter von `visual-check` (Design-Studio aus, erweiterungen/36), also kein Bildvergleich. */
type Problem = 'denied' | 'source' | 'size' | 'position' | 'stale' | 'capture' | 'unavailable'
interface Pair {
  before: VisualFrame
  after: VisualFrame
  mask: Uint8ClampedArray
  changed: number
  anchor?: ReviewNote['anchor'] | undefined
}

export const useVisualReviewStore = defineStore('visual-review', () => {
  const tabs = useBrowserTabsStore()
  const marking = useBrowserMarkingStore()
  const capabilities = useCapabilitiesStore()
  /** Der Prüftab kommt vom Anbieter von `visual-check`; der Kern kennt keinen (erweiterungen/36, Entscheidung 3). */
  const provider = () => capabilities.get('visual-check')
  const available = computed(() => provider() !== undefined)
  const approvalNow = async () => {
    const read = await provider()?.approval()
    return read && 'value' in read ? read.value : null
  }
  const nav = useWorkflowNavigationStore()
  const environment = useEnvironmentStore()
  const target = shallowRef<Target>()
  const before = shallowRef<VisualFrame>()
  const pair = shallowRef<Pair>()
  const index = ref(-1)
  const busy = ref(false)
  const issue = ref<Problem>()
  const focus = ref('')
  const tabId = computed(() => (before.value ? target.value?.checkTab : target.value?.designTab))
  const here = computed(() => !!tabId.value && tabs.activeId === tabId.value)
  function reset() {
    target.value = undefined
    before.value = undefined
    pair.value = undefined
    issue.value = undefined
  }
  watch(() => environment.environment?.path, reset)
  watch(
    () => {
      const current = provider()?.current()
      return current && 'value' in current ? current.value : null
    },
    (state) => {
      const active = target.value
      if (active && !visualTarget(state, active.ticket.sessions, Date.now(), active.checkTab)) {
        pair.value = undefined
        issue.value = 'denied'
      }
    }
  )

  async function matchesFile(id: string, path: string, worktree: string) {
    const read = await provider()?.resolve({ id })
    const resolved = read && 'value' in read ? read.value : undefined
    return (
      !!resolved &&
      !('reason' in resolved) &&
      resolved.kind === 'file' &&
      resolved.where === 'session' &&
      resolved.root === worktree &&
      resolved.path === path
    )
  }
  async function resolve(ticket: Ticket, selection?: ReviewSelection) {
    if (!provider()) return { reason: 'unavailable' } as const
    const checkTab = studioTarget(await approvalNow(), ticket.sessions, Date.now())
    const check = tabs.tabs.find((tab) => tab.id === checkTab && tab.check && !tab.chat)
    if (!checkTab || !check?.source) return { reason: 'denied' } as const
    // Eine registrierte URL allein belegt nicht, aus welchem Worktree
    // der Server liefert. Der interaktive Prüftab bleibt davon unabhängig.
    if (!selection || !check.prototypeId || check.source.kind !== 'file') return { reason: 'source' } as const
    const [design, assignment, resolved] = await Promise.all([
      api.workflow.reviewDesign(ticket.path),
      api.workflow.assignment(ticket.path),
      matchesFile(check.prototypeId, check.source.path, selection.worktree)
    ])
    if (!resolved) return { reason: 'source' } as const
    const { head } = selection
    if (!design || !head || !isFullHash(head) || assignment.current?.hash !== ticket.hash)
      return { reason: 'source' } as const
    if (!(await sameVersion(selection, ticket.path))) return { reason: 'stale' } as const
    return {
      ...design,
      head,
      checkTab,
      address: addressOf(check.source),
      selection,
      revision: selection.fingerprint ?? head
    }
  }
  async function sameVersion({ head, worktree, fingerprint }: ReviewSelection, ticket: string) {
    const read = await api.git.worktreeDetails({ path: worktree })
    if (!read.ok) return false
    const details = withoutReviewArtifacts(read, ticket)
    if (details.head !== head || !details.uncommitted) return false
    if (!details.uncommitted.length) return !fingerprint
    if (!fingerprint) return false
    const measured = await withOpenLines(worktree, details, () => true)
    return measured?.fingerprint === fingerprint && !('reason' in measured.total)
  }
  async function begin(ticket: Ticket, point: number, selection?: ReviewSelection) {
    if (busy.value) return
    const plan = ticket.criteria[point]?.plan
    if (plan?.reference.kind !== 'studio') return
    busy.value = true
    reset()
    index.value = point
    try {
      const source = await resolve(ticket, selection)
      if ('reason' in source) {
        issue.value = source.reason
        return
      }
      const opened = await tabs.openTab({ kind: 'file', path: source.path })
      const tab = tabs.active
      if (
        (opened && 'reason' in opened) ||
        !tab ||
        tab.check ||
        tab.prototypeId ||
        tab.source?.kind !== 'file' ||
        tab.source.path !== source.path
      ) {
        issue.value = 'source'
        return
      }
      target.value = { ...source, index: point, ticket, view: plan.expectation, designTab: tab.id }
      tabs.setViewport({ preset: 'desktop' })
      if (!opened) await tabs.reload()
    } catch {
      issue.value = 'source'
    } finally {
      busy.value = false
    }
  }

  async function validate(active: Target) {
    const current = await resolve(active.ticket, active.selection)
    if ('reason' in current) return current.reason
    if (
      current.checkTab !== active.checkTab ||
      current.hash !== active.hash ||
      current.head !== active.head ||
      current.address !== active.address
    )
      return 'stale'
    if (!before.value && (tabs.active?.source?.kind !== 'file' || tabs.active.source.path !== active.path))
      return 'stale'
    if (!visualTarget(await approvalNow(), active.ticket.sessions, Date.now(), active.checkTab)) return 'denied'
    return
  }
  function selected(active: Target, first: VisualFrame, last: VisualFrame) {
    if (marking.area) return visualAnchor(active, first, last, marking.area)
    const node = marking.targets[0]
    if (node) return visualAnchor(active, first, last, node.box, node.anchor.role + ' ' + node.anchor.name)
    return
  }
  function stillVisible(active: Target, seen: NonNullable<typeof marking.page>) {
    const tab = tabs.active
    return (
      seen === marking.page &&
      seen.tabId === tabId.value &&
      !tab?.newVersion &&
      !tab?.problem &&
      tab?.guest?.documentEpoch === seen.documentEpoch &&
      target.value === active
    )
  }
  async function showResult(active: Target, frame: VisualFrame) {
    before.value = frame
    tabs.setMode('browse')
    await tabs.activate(active.checkTab)
    if (!here.value) return
    tabs.setViewport({ preset: 'custom', width: frame.width, height: frame.height })
    const loaded = await tabs.reload()
    if (!loaded || 'reason' in loaded) issue.value = 'source'
  }
  async function take() {
    const active = target.value
    if (!active || !here.value || busy.value) return
    if (tabs.mode === 'browse') {
      tabs.setMode('elements')
      return
    }
    const seen = marking.page
    if (!seen?.image || !seen.scroll || marking.targets.length > 1) {
      issue.value = 'capture'
      return
    }
    busy.value = true
    try {
      const frame = await decodeFrame(seen.image, seen.viewport, seen.scroll)
      issue.value = await validate(active)
      if (issue.value) return
      if (!frame || !stillVisible(active, seen)) {
        issue.value = 'stale'
        return
      }
      if (!before.value) {
        await showResult(active, frame)
        return
      }
      const diff = compareFrames(before.value, frame)
      if ('reason' in diff) {
        issue.value = diff.reason
        return
      }
      pair.value = { ...diff, before: before.value, after: frame, anchor: selected(active, before.value, frame) }
      tabs.setMode('browse')
    } catch {
      issue.value = 'capture'
    } finally {
      busy.value = false
    }
  }
  function back() {
    const active = target.value
    if (!active) return
    focus.value = active.ticket.path
    reset()
    tabs.setMode('browse')
    nav.openReview(active.ticket.path)
  }
  return {
    available,
    target,
    here,
    pair,
    before,
    index,
    busy,
    issue,
    focus,
    take,
    begin,
    back,
    interact: () => {
      pair.value = undefined
    }
  }
})
