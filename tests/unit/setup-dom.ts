/** Vor jedem Test im Projekt `dom`: frische Fake-API, Sprache Deutsch. */
import { beforeEach } from 'vitest'
import { setLanguage } from '../../src/renderer/src/composables/use-i18n'
import { useFakeApi } from './api-module'
import { createFakeApi } from './fake-api'

// happy-dom kennt `autofocus` nur als Attribut. Ohne die Eigenschaft setzt Vue
// `:autofocus="false"` als leeres Attribut, und jeder Knopf wäre vorgewählt.
if (!('autofocus' in HTMLElement.prototype)) {
  Object.defineProperty(HTMLElement.prototype, 'autofocus', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('autofocus')
    },
    set(this: HTMLElement, value: boolean) {
      this.toggleAttribute('autofocus', value)
    }
  })
}

beforeEach(() => {
  useFakeApi(createFakeApi())
  setLanguage('de')
})
