import type { InjectionKey, ShallowRef } from 'vue'

/** Eine Rücknahme je geöffneter Datei. Kein Dateitext bleibt über das Schließen hinaus im Fenster. */
export const reviewUndo: InjectionKey<ShallowRef<{ before: string; after: string } | undefined>> = Symbol('review-undo')
