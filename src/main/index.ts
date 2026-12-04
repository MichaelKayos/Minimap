// Einstieg des Hauptprozesses. Alles Weitere steht in `app/compose.ts`.
import { app } from 'electron'
import { compose } from './app/compose'
import { hostParts } from './app/host-parts'

/** Wie `appId` in electron-builder.yml: Taskleiste und Blinken gehören so zum Programm Minimap. */
const APP_USER_MODEL_ID = 'local.minimap'

const parts = hostParts()
if (parts.platform.id === 'win32') app.setAppUserModelId(APP_USER_MODEL_ID)
compose(parts)
