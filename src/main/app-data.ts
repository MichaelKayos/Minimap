/** Der Speicher der App-Daten, den `app/compose.ts` einmal setzt (Port `ports/app-data.ts`). */
import type { AppData } from './ports/app-data'

let store: AppData | undefined

export function provideAppData(data: AppData): void {
  store = data
}

export function appData(): AppData {
  if (!store) throw new Error('provideAppData fehlt.')
  return store
}
