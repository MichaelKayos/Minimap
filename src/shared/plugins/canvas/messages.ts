/** Die Texte der Erweiterung `canvas`, getrennt von ihren Daten (performance/10, `../messages.ts`). */
import { canvas as canvasDe } from '../../i18n/de/canvas'
import { canvasSources as canvasSourcesDe } from '../../i18n/de/canvas-sources'
import { whiteboardCreate as whiteboardCreateDe } from '../../i18n/de/whiteboard-create'
import { whiteboardEditor as whiteboardEditorDe } from '../../i18n/de/whiteboard-editor'
import { whiteboardInk as whiteboardInkDe } from '../../i18n/de/whiteboard-ink'
import { whiteboardTemplates as whiteboardTemplatesDe } from '../../i18n/de/whiteboard-templates'
import { whiteboardTransfer as whiteboardTransferDe } from '../../i18n/de/whiteboard-transfer'
import { whiteboards as whiteboardsDe } from '../../i18n/de/whiteboards'
import { canvas as canvasEn } from '../../i18n/en/canvas'
import { canvasSources as canvasSourcesEn } from '../../i18n/en/canvas-sources'
import { whiteboardCreate as whiteboardCreateEn } from '../../i18n/en/whiteboard-create'
import { whiteboardEditor as whiteboardEditorEn } from '../../i18n/en/whiteboard-editor'
import { whiteboardInk as whiteboardInkEn } from '../../i18n/en/whiteboard-ink'
import { whiteboardTemplates as whiteboardTemplatesEn } from '../../i18n/en/whiteboard-templates'
import { whiteboardTransfer as whiteboardTransferEn } from '../../i18n/en/whiteboard-transfer'
import { whiteboards as whiteboardsEn } from '../../i18n/en/whiteboards'
import { pluginMessages } from '../define'

export const canvasMessages = pluginMessages({
  de: {
    canvas: canvasDe,
    canvasSources: canvasSourcesDe,
    whiteboards: whiteboardsDe,
    whiteboardCreate: whiteboardCreateDe,
    whiteboardEditor: whiteboardEditorDe,
    whiteboardInk: whiteboardInkDe,
    whiteboardTemplates: whiteboardTemplatesDe,
    whiteboardTransfer: whiteboardTransferDe
  },
  en: {
    canvas: canvasEn,
    canvasSources: canvasSourcesEn,
    whiteboards: whiteboardsEn,
    whiteboardCreate: whiteboardCreateEn,
    whiteboardEditor: whiteboardEditorEn,
    whiteboardInk: whiteboardInkEn,
    whiteboardTemplates: whiteboardTemplatesEn,
    whiteboardTransfer: whiteboardTransferEn
  }
})
