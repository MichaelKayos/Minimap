import {
  effectScope,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  ref,
  watch,
  type EffectScope,
  type Ref
} from 'vue'

/** Ein Store, der dem Hauptprozess folgt (architecture/100). */
export interface Follower {
  follow(): void
}

/**
 * Lässt die Stores der Liste dem Hauptprozess folgen, in einem eigenen `effectScope`
 * (architecture/100). Er hängt am Scope des Aufrufers (`App`, `EnvironmentView`) und endet
 * mit ihm: Jeder Store meldet sich dann ab und kann einem neuen Besitzer folgen. In einer
 * Komponente beginnt das Folgen beim Einhängen, beim Rendern ohne DOM also nie.
 */
export function useFollowers(followers: readonly Follower[]): void {
  const scope = effectScope()
  const start = (): void =>
    void scope.run(() => {
      for (const follower of followers) follower.follow()
    })
  if (getCurrentInstance()) onMounted(start)
  else start()
  onScopeDispose(() => scope.stop())
}

/**
 * Das `follow()` eines Stores: `start` meldet sich an und gibt zurück, was wieder abmeldet.
 * Einmal je Scope; mit dem Scope endet es, danach folgt ein neuer Aufruf wieder.
 * Ohne Scope (etwa im Test eines Stores) bleibt die Anmeldung, solange die Seite lebt.
 */
export function followOnce(start: () => readonly (() => void)[], following: Ref<boolean> = ref(false)): () => void {
  return () => {
    if (following.value) return
    following.value = true
    const stops = start()
    onScopeDispose(() => {
      following.value = false
      for (const stop of stops) stop()
    }, true)
  }
}

/**
 * Die Stores der Erweiterungen, die laufen (erweiterungen/08, Schalter der Liste): je Erweiterung (`id`) ein eigener
 * Bereich. Geht eine aus, endet ihrer und ihre Stores melden sich ab; geht sie an, folgen sie in einem neuen. Mit dem
 * Bereich des Aufrufers enden alle.
 */
export function switchedFollowers(
  running: () => readonly (readonly [id: string, make: () => readonly Follower[]])[]
): Follower {
  return {
    follow() {
      const owner = getCurrentScope()
      const scopes = new Map<string, EffectScope>()
      watch(
        running,
        (now) => {
          const ids = new Set(now.map(([id]) => id))
          for (const [id, scope] of scopes)
            if (!ids.has(id)) {
              scope.stop()
              scopes.delete(id)
            }
          for (const [id, make] of now) {
            if (scopes.has(id)) continue
            // Ein Kind des Aufrufers: Es endet mit ihm, auch wenn es erst später entsteht.
            const scope = owner?.run(() => effectScope()) ?? effectScope(true)
            scopes.set(id, scope)
            scope.run(() => make().forEach((follower) => follower.follow()))
          }
        },
        { immediate: true }
      )
    }
  }
}
