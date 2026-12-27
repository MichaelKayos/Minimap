/**
 * Was die Canvas am Backend ändert (erweiterungen/08, architecture/77): Speichern ihrer Datei. Gehört zur
 * Kern-Erweiterung Canvas; Argumente und Antwort gehen unverändert durch.
 */
import { defineStore } from 'pinia'
import { api } from '../app/api'

export const useCanvasWrites = defineStore('canvas-writes', () => ({
  save: (request: Parameters<typeof api.canvas.save>[0]): ReturnType<typeof api.canvas.save> => api.canvas.save(request)
}))
