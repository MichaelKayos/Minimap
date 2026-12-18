import { computed, onMounted, onScopeDispose } from 'vue'
import { loadPlan, windowSteps } from './use-load-plan'
import { useEnvironmentStore } from '../stores/environment'
import { useViewStore } from '../stores/view'
import { useSettingsStore } from '../stores/settings'
import { reportError } from '../errors/report-error'

/** Erst nach der Anmeldung der Fenster-Stores aufrufen. Die Einstellungen werden nur einmal gelesen. */
export function useWindowStart() {
  const settings = useSettingsStore()
  const environments = useEnvironmentStore()
  const view = useViewStore()
  const plan = loadPlan(windowSteps)
  let alive = true
  onScopeDispose(() => {
    alive = false
  })
  async function identify() {
    plan.begin('environment')
    try {
      const project = await environments.load()
      // Nur beim tatsächlichen Fensterstart, vor dem ersten Verlaufseintrag der Umgebung.
      if (alive && project && view.view.kind === 'grid') void view.navigate({ type: 'page', kind: 'dashboard' })
      if (alive) plan.end('environment')
    } catch (error) {
      if (!alive) return
      plan.end('environment', 'failed')
      reportError('Umgebung des Fensters laden', error)
    }
  }
  plan.begin('settings')
  onMounted(async () => {
    const ready = await settings.initialRead()
    if (!alive) return
    plan.end('settings', ready ? 'done' : 'limited')
    await identify()
  })
  const retry = computed(() => (plan.current.value?.state === 'failed' ? identify : undefined))
  return { rows: plan.rows, retry }
}
