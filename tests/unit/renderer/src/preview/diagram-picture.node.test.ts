import { describe, expect, it } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import { exportProblem } from '@src/renderer/src/preview/diagram-picture'
import { fileReasonText } from '@src/shared/file-problem'

describe('exportProblem: warum das Speichern eines Diagramms scheiterte (infrastructure/27)', () => {
  it('ein Bild, das sich nicht zeichnen ließ, oder der Grund der Datei', () => {
    expect(exportProblem('invalid')).toBe(m().diagrams.failed)
    expect(exportProblem('missing')).toBe(fileReasonText('missing', m().failures.file))
  })
})
