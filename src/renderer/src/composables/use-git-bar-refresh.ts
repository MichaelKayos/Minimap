/**
 * Wann die Git-Leiste neu liest (git/06): beim Öffnen, wenn sich Branch oder
 * Zustand des Checkouts ändern (die Statusleiste beobachtet beides schon, ADR
 * 0017) und wenn das Fenster den Fokus zurückbekommt. Die geteilte Stash-Liste kann sich auch ohne lokalen Wechsel ändern.
 * Darum die sichtbare Liste regelmäßig nachlesen. Kein Fetch. Beim Schließen verfällt der Stand.
 */
import { effectScope, onBeforeUnmount, onMounted, onScopeDispose, watch } from 'vue'
import { api } from '../app/api'
import { useGitBarStore } from '../stores/git-bar'
import { useGitBranchStore } from '../stores/git-branch'
import { useGitBranchesStore } from '../stores/git-branches'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useGitHistoryStore } from '../stores/git-history'
import { useGitStashesStore } from '../stores/git-stashes'
import { useGitWorkingStore } from '../stores/git-working'
import { useDomEvent, useInterval } from './use-dom-event'

type Reload = () => void
/** Leiste und Kontrollzentrum teilen sich dieselben Listen und genau ein Abo je Fenster. */
function sharedReads(working: ReturnType<typeof useGitWorkingStore>) {
  const stashes = useGitStashesStore()
  const branches = useGitBranchesStore()
  const checkout = useGitCheckoutStore()
  const branch = useGitBranchStore()
  const bar = useGitBarStore()
  const listeners = new Set<Reload>()
  const scope = effectScope(true)
  function reload() {
    void working.load()
    void stashes.load()
    void branches.load()
    for (const load of listeners) load()
  }
  scope.run(() => {
    const expanded = () => !bar.collapsed.includes('stashes')
    let pending = false
    function refreshStashes() {
      if (pending || document.hidden) return
      pending = true
      void stashes.load().finally(() => {
        pending = false
      })
    }
    useInterval(refreshStashes, 5000, expanded)
    watch(expanded, (show) => {
      if (show) refreshStashes()
    })
    onScopeDispose(api.gitActions.onInstallationChanged(reload))
    watch([() => checkout.checkout, () => branch.branch], reload)
    useDomEvent('window', 'focus', reload)
  })
  return {
    listeners,
    reload,
    stop() {
      scope.stop()
      working.clear()
      stashes.clear()
    }
  }
}
const readers = new WeakMap<ReturnType<typeof useGitWorkingStore>, ReturnType<typeof sharedReads>>()

export function useGitBarRefresh(scopedHistory?: Reload) {
  const working = useGitWorkingStore()
  const history = useGitHistoryStore()
  const load = scopedHistory ?? (() => void history.load())
  function reload() {
    readers.get(working)?.reload()
  }
  onMounted(() => {
    let owner = readers.get(working)
    if (!owner) {
      owner = sharedReads(working)
      readers.set(working, owner)
    }
    owner.listeners.add(load)
    if (owner.listeners.size === 1) owner.reload()
    else load()
  })
  onBeforeUnmount(() => {
    const owner = readers.get(working)
    if (!scopedHistory) history.clear()
    if (!owner) return
    owner.listeners.delete(load)
    if (!owner.listeners.size) {
      owner.stop()
      readers.delete(working)
    }
  })
  return reload
}
