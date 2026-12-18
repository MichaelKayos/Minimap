// Bau der zweiten E2E-Stufe (Ticket 18): echte Plattform, nachgebautes `claude`.
// Ein eigener Bau statt eines zweiten Einstiegs: Mit zweien lägen die geteilten
// Teile in einem Chunk, und der Pfad zur Oberfläche stimmte nicht mehr.
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import { mainInputs } from '../../../electron.vite.config'
import e2eConfig, { e2eMainDefine } from './electron.vite.config'

export default defineConfig({
  ...e2eConfig,
  main: {
    define: e2eMainDefine,
    build: {
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, 'main-real.ts'),
          ...mainInputs(resolve(import.meta.dirname, '../../..'))
        }
      }
    }
  }
})
