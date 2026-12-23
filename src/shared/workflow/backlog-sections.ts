/**
 * Die einklappbaren Abschnitte des Feature Backlogs: die Epics und die Features ohne Epic. Eigenes Modul ohne die
 * Ableitungen in `./backlog.ts`: Die Einstellungen lädt die Oberfläche vor dem ersten Bild (`npm run budget`).
 */
export const BACKLOG_SECTIONS = ['epics', 'loose', 'review'] as const
export type BacklogSection = (typeof BACKLOG_SECTIONS)[number]
