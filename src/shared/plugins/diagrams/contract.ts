/** Die Diagramme haben keinen eigenen Vertrag: Ihre Datei liest und beobachtet die Vorschau (`preview.*`). */
import { withContract } from '../define'
import { diagramsPlugin } from './index'

export const diagramsWithContract = withContract(diagramsPlugin, {})
