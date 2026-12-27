/**
 * Die Stores des Design-Studios, die dem Hauptprozess folgen, solange die Umgebung steht und das Studio läuft
 * (`followers`, erweiterungen/36; vorher in `use-environment-followers.ts`). Geht das Studio aus, folgen sie nicht
 * mehr; die Browser-Tabs und das Markieren bleiben im Kern (Gäste der Chat-Vorschau, erweiterungen/30).
 */
import { useStudioStore } from '../../stores/studio'
import { useStudioAnchoringStore } from '../../stores/studio-anchoring'
import { useStudioCheckStore } from '../../stores/studio-check'
import { useStudioDevStore } from '../../stores/studio-dev'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import { useStudioNotesStore } from '../../stores/studio-notes'

export const studioFollowers = () => [
  // Der Reiter „Studio“ (design-studio/08).
  useStudioStore(),
  // Die Designsysteme des Studios und ihr Abschnitt in der Seitenleiste (design-systems/05).
  useStudioDesignSystemsStore(),
  // Die Rückmeldungen des Studios und „Kommentar hinzufügen“ (design-studio/15).
  useStudioNotesStore(),
  // Aufträge und ihr Zustelljournal (design-studio/17).
  useStudioHandoffsStore(),
  // Der Prüftab und seine Freigabe (design-studio/20).
  useStudioCheckStore(),
  // Der Dev-Browser aus der Session: Ansicht auf Bitte des Hauptprozesses (agent-driven-interactions/61).
  useStudioDevStore(),
  // Ihre Ziele auf dem Dokument des aktiven Tabs wiederfinden (design-studio/19).
  useStudioAnchoringStore()
]
