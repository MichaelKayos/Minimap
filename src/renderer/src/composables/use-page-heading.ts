/**
 * Der Fokus auf der Überschrift einer Seite im Hauptbereich hat einen Besitzer: `MainPages.vue`
 * (`headingFocusKey`, mit seinen Prüfungen `hidden` und `ownsFocus`). Eine Seite, deren Code erst beim
 * Öffnen lädt (die Kostenseiten, kosten/06, 07), hat ihre Überschrift noch nicht, wenn `MainPages` sie
 * sucht; erscheint sie, meldet die Seite sie mit `usePageHeading`, und `MainPages` entscheidet.
 */
import { inject, onMounted, provide, type InjectionKey, type Ref } from 'vue'

type HeadingShown = (heading: HTMLElement) => void

const pageHeadingShown: InjectionKey<HeadingShown> = Symbol('page-heading-shown')

/** Für den Besitzer des Fokus: `shown` bekommt jede Überschrift, die eine Seite meldet. */
export function providePageHeading(shown: HeadingShown): void {
  provide(pageHeadingShown, shown)
}

/** Ohne Besitzer (eine Seite allein, etwa im Test oder im Clickdummy) bekommt die Überschrift den Fokus gleich. */
const focusAlone: HeadingShown = (heading) => heading.focus({ preventScroll: true })

/** Für die Seite: meldet ihre Überschrift, sobald sie im Dokument steht. */
export function usePageHeading(heading: Readonly<Ref<HTMLElement | null>>): void {
  const shown = inject(pageHeadingShown, focusAlone)
  onMounted(() => {
    if (heading.value) shown(heading.value)
  })
}
