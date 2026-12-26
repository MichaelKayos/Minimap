/**
 * Wohin der Fokus geht, wenn die Ansicht wechselt: Eine geöffnete Ansicht nimmt ihn mit ihrer Überschrift auf
 * (`ViewHeader.vue`), der Weg zurück führt auf die Zeile, von der man kam. Gibt es sie nicht mehr, steht er auf der
 * Überschrift dessen, was dann da ist.
 */
import { inject, nextTick, provide, ref, watch, type InjectionKey, type Ref } from 'vue'

/** Die Kennung der Zeile, zu der es zurückgeht. */
const returnKey: InjectionKey<Ref<string | undefined>> = Symbol('returnRow')

/** Statt einer Zeile: der Knopf, der das Formular öffnete. */
export const createRow = 'create'

/** Ob der Fokus frei ist oder nur auf einer Überschrift wartet: Wer schon woanders ist, bleibt dort. */
function isWaiting(): boolean {
  const { activeElement: active } = document
  return !active || active === document.body || active.tagName === 'H1'
}

/** Für `PhoneApp.vue`; die Rückgabe gehört hinter jeden Wechsel. `row`: die Kennung der Zeile, von der man kam. */
export function useViewFocus(panes: Readonly<Ref<HTMLElement | null>>): (row?: string) => Promise<void> {
  const wanted = ref<string>()
  provide(returnKey, wanted)
  return async (row) => {
    wanted.value = row
    await nextTick()
    if (document.activeElement && document.activeElement !== document.body) return
    panes.value?.querySelector<HTMLElement>('.view h1, :not(.detail) > .master h1')?.focus()
  }
}

/** Für eine Zeile, die eine Ansicht öffnet. Sie darf auch erst nach dem Wechsel erscheinen. */
export function useRowFocus(row: Readonly<Ref<HTMLElement | null>>, id: () => string): void {
  const wanted = inject(returnKey)
  if (!wanted) return
  watch(
    [wanted, row],
    () => {
      if (!row.value || wanted.value !== id()) return
      wanted.value = undefined
      if (isWaiting()) row.value.focus()
    },
    { flush: 'post' }
  )
}
