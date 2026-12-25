/**
 * Setzt die Stile einer Komponente wirklich ins Dokument: Vitest lässt `<style>` sonst weg. So prüft ein Test, ob eine
 * `scoped`-Regel ihr Element trifft, auch wenn es aus einer Komponente mit mehreren Wurzeln stammt (remote-control/04).
 */
import { compileStyle, parse } from 'vue/compiler-sfc'
import type { Component } from 'vue'

/** `source` ist die Datei der Komponente, importiert mit `?raw`. Liefert das Entfernen der Stile. */
export function applyScopedStyle(component: Component, source: string): () => void {
  const { __scopeId: id } = component as { __scopeId?: string }
  if (!id) throw new Error('Die Komponente hat keine Scope-ID')
  const element = document.createElement('style')
  element.textContent = parse(source)
    .descriptor.styles.map(
      ({ content, scoped }) => compileStyle({ source: content, filename: 'component.vue', id, scoped: !!scoped }).code
    )
    .join('\n')
  document.head.append(element)
  return () => element.remove()
}
