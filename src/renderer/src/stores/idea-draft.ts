import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

// Der Assistent gibt nur den aktuellen Entwurf im selben Fenster und Projekt
// zur ausdrücklichen Übernahme frei. Ohne Quelle gibt es keinen Text.
export const useIdeaDraftStore = defineStore('idea-draft', () => {
  const source = shallowRef<{ environment: string; text: string }>()
  return {
    set(environment: string | undefined, text: string) {
      source.value = environment ? { environment, text } : undefined
    },
    read(environment: string) {
      return source.value?.environment === environment ? source.value.text : ''
    }
  }
})
