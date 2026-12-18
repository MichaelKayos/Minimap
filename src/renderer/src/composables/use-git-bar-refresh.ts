/**
 * Wann die Git-Leiste neu liest (git/06): beim Öffnen, wenn sich Branch oder
 * Zustand des Checkouts ändern (die Statusleiste beobachtet beides schon, ADR
 * 0017) und wenn das Fenster den Fokus zurückbekommt. Die geteilte Stash-Liste kann sich auch ohne lokalen Wechsel ändern.
 * Darum die sichtbare Liste regelmäßig nachlesen. Kein Fetch. Beim Schließen verfällt der Stand.
 */
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { api } from '../app/api'
import { useGitBarStore } from '../stores/git-bar'
import { useGitBranchStore } from '../stores/git-branch'
import { useGitBranchesStore } from '../stores/git-branches'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useGitHistoryStore } from '../stores/git-history'
import { useGitStashesStore } from '../stores/git-stashes'
import { useGitWorkingStore } from '../stores/git-working'
import { useDomEvent, useInterval } from './use-dom-event'

export function useGitBarRefresh(): void {
  const working = useGitWorkingStore()
  const stashes = useGitStashesStore()
  const history = useGitHistoryStore()
  const checkout = useGitCheckoutStore()
  const branch = useGitBranchStore()
  const branches = useGitBranchesStore()

  function reload(): void {
    void working.load()
    void stashes.load()
    void history.load()
    void branches.load()
  }

  const bar = useGitBarStore()
  const expanded = () => !bar.collapsed.includes('stashes')
  let pending = false
  function refreshStashes(): void {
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

  onMounted(reload)
  onBeforeUnmount(api.gitActions.onInstallationChanged(reload))
  watch([() => checkout.checkout, () => branch.branch], reload)
  useDomEvent('window', 'focus', reload)
  onBeforeUnmount(() => {
    working.clear()
    stashes.clear()
    history.clear()
  })
}
