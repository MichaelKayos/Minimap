/** Die Seite als App installieren. Bietet der Browser keinen Dialog an, hilft ein Hinweis auf sein Menü weiter. */
import { ref } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'

/** Beide Ereignisse kennt nur Chromium, TypeScript darum nicht. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: InstallEvent
    appinstalled: Event
  }
}

export function useInstall() {
  const installed = ref(
    matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && !!navigator.standalone)
  )
  const needsHelp = ref(false)
  let offer: InstallEvent | undefined
  useDomEvent('window', 'beforeinstallprompt', (event) => {
    event.preventDefault()
    offer = event
  })
  useDomEvent('window', 'appinstalled', () => (installed.value = true))

  async function install(): Promise<void> {
    needsHelp.value = !offer
    await offer?.prompt()
    offer = undefined
  }
  return { installed, needsHelp, install }
}
