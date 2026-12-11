import { setupVueFlow, VueFlowInjection, type VueFlowInstance } from '@xyflow/vue'
import { onScopeDispose, provide } from 'vue'

/** Vue Flow beobachtet Knoten nach der ersten Messung erneut. Das muss im nächsten Frame geschehen. */
export function useCanvasFlow(id: string): VueFlowInstance {
  const flow = setupVueFlow({ id })
  const measure = flow.updateNodeDimensions
  type Update = Parameters<typeof measure>[0][number]
  const pending = new Map<string, Update>()
  let frame: number | undefined
  /** Eine erzwungene Messung bleibt erzwungen, auch wenn im selben Frame eine gewöhnliche folgt. */
  const merged = (previous: Update | undefined, update: Update): Update =>
    previous?.forceUpdate ? { ...update, forceUpdate: true } : update

  const updateNodeDimensions: typeof measure = (updates) => {
    for (const update of updates) pending.set(update.id, merged(pending.get(update.id), update))
    if (frame !== undefined) return
    frame = requestAnimationFrame(() => {
      frame = undefined
      const mounted = [...pending.values()].filter(({ nodeElement }) => nodeElement?.isConnected)
      pending.clear()
      if (mounted.length) measure(mounted)
    })
  }

  onScopeDispose(() => {
    if (frame !== undefined) cancelAnimationFrame(frame)
    pending.clear()
  })

  const instance = { ...flow, updateNodeDimensions }
  provide(VueFlowInjection, instance)
  return instance
}
