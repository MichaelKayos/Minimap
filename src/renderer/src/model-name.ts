/**
 * Das Model kurz, damit es neben Status und Zeit nicht vorlaut wird:
 * „claude-sonnet-5-5“ heißt „sonnet-5-5“, ein Datum dahinter fällt weg. Der
 * Tooltip nennt es ganz.
 */
export function shortModel(model: string | undefined): string | undefined {
  return model?.replace(/^claude-/, '').replace(/-\d{8}$/, '')
}
