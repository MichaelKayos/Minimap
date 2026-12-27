import { onScopeDispose, ref } from 'vue'

export function useTerminalPasteNotice() {
  /** Kurz sichtbar, wenn Strg+V nichts fand, was ins Terminal passt (T14). */
  const pasteNotice = ref(false)
  let pasteNoticeTimer: ReturnType<typeof setTimeout> | undefined
  function showPasteNotice(): void {
    pasteNotice.value = true
    clearTimeout(pasteNoticeTimer)
    pasteNoticeTimer = setTimeout(() => (pasteNotice.value = false), 3_000)
  }

  onScopeDispose(() => clearTimeout(pasteNoticeTimer))
  return { pasteNotice, showPasteNotice }
}
