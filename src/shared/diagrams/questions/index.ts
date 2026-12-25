/** Die häufigen Fragen mit ihrem Bild. Eine neue Frage ist ein Eintrag in `software.ts` oder `product.ts`. */
import { PRODUCT_QUESTIONS } from './product'
import type { DiagramQuestion } from './question'
import { SOFTWARE_QUESTIONS } from './software'

export const DIAGRAM_QUESTIONS: readonly DiagramQuestion[] = [...SOFTWARE_QUESTIONS, ...PRODUCT_QUESTIONS]
