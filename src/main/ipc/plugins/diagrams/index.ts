import { diagramsWithContract } from '../../../../shared/plugins/diagrams/contract'
import { defineMainPlugin } from '../define'

/** Ohne eigene Routen: Die Ansicht bekommt den Text der Datei von der Vorschau und schreibt nichts. */
export const diagramsMain = defineMainPlugin(diagramsWithContract, { routes: () => ({}) })
