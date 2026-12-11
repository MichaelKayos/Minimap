import { setupVueFlow, VueFlowInjection, type VueFlowInstance } from '@xyflow/vue'
import { onScopeDispose, provide } from 'vue'

/** Vue Flow beobachtet Knoten nach der ersten Messung erneut. Das muss im nächsten Frame geschehen. */
export function useCanvasFlow(id: string): VueFlowInstance {
  const flow = setupVueFlow({ id })
  const measure = flow.updateNodeDimensions
  const pending = new Map<string, Parameters<typeof measure>[0][number]>()
  let frame: number | undefined

  const updateNodeDimensions: typeof measure = (updates) => {
    for (const update of updates) {
      const previous = pending.get(update.id)
      pending.set(update.id, previous?.forceUpdate ? { ...update, forceUpdate: true } : update)
    }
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
