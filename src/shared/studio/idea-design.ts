/**
 * Was die Ideation vom gewählten Designsystem braucht (design-systems/11, D19):
 * Das Studio liest es (`src/main/studio/idea-design-system.ts`), die Ideation
 * der Assistenten nutzt es (erweiterungen/30). Darum steht die Form in shared.
 */
export interface IdeaDesignSystem {
  id: string
  /** Der Text der `DESIGN.md`, höchstens 24 KB. */
  design: string
  /** Der Text seiner `tokens.css` aus den gültigen Tokens (D10). */
  css: string
  /**
   * Der Hash der Leitlinien in `design`, wie ihn die Liste rechnet (D17): Die
   * Fassung entsteht nach genau ihnen und steht darum auf aktuell (D38).
   */
  guidanceHash: string
}
