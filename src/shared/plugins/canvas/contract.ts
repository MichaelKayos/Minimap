/**
 * Die Daten der Kern-Erweiterung `canvas` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { canvas } from '../../contract/canvas'
import { whiteboardLibrary } from '../../contract/whiteboard-library'
import { withContract } from '../define'
import { canvasPlugin } from './index'

export const canvasWithContract = withContract(canvasPlugin, { canvas, whiteboardLibrary })
