import { datasetEntries, datasetEvidence, datasetRows, datasetSource } from '../../datasets/dataset'
import { defineBlock } from './envelope'

/**
 * Eine Datensicht aus Spalten mit Einheit, Zeilen mit Beleg und den genannten Quellen (`datasets/dataset.ts`, dieselbe
 * Form wie der Datenknoten im Compose-Baum). Tabelle, Diagramm und Export zeigen dieselben Zeilen; das Diagramm ist
 * nur eine zweite Ansicht. Was mehrere Felder betrifft, prüft `datasetFits` (eingehängt in `index.ts`, weil eine
 * Variante nur reine Objekte nimmt).
 */
export const dataBlock = defineBlock(
  'data',
  datasetEntries(datasetRows(datasetEvidence, 1000), datasetSource, { columns: 24, sources: 50 })
)
