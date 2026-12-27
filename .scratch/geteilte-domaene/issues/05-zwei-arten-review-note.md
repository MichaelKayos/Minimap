# 05: Zwei Arten von Notizen heißen `ReviewNote`

**What to build:** Entscheiden, wie die Notizen zu Dokumenten in der Vorschau heißen und wo ihr Modell liegt, damit sie sich im Code und im Glossar von der Prüfnotiz am Ticket unterscheiden.

**Type:** grilling

**Status:** needs-triage

## Befund

- `src/shared/review-notes.ts:53` exportiert `ReviewNote` für Notizen zu Dokumenten (Ablage `.minimap/reviews/`, gelesen in `src/main/explorer/review-notes.ts`, gezeigt in `src/renderer/src/components/preview/`).
- `src/shared/workflow/review-notes.ts:41` exportiert ebenfalls `ReviewNote`, mit anderer Form, für die Prüfnotiz am Ticket (`GLOSSARY.md:378`, gelesen in `src/main/workflow/review-notes.ts`).
- Gleiche Datei- und Typnamen in beiden Schichten. Das Glossar kennt nur die Prüfnotiz; die Notiz zu einem Dokument hat keinen Begriff.
- Folge: Ein Import über die Autovervollständigung trifft leicht die falsche Datei, und Agenten verwechseln die beiden Ablagen.

## Abnahmekriterien

- [ ] Ein Begriff für die Notiz zu einem Dokument ist entschieden und steht in `GLOSSARY.md`, mit Abgrenzung zur Prüfnotiz.
  - Prüfung: standard · Glossar nennt beide Begriffe und ihre Modelle im Code · manual
- [ ] Neuer Name und Ort des Moduls (etwa ein Ordner neben `explorer/`) sind festgehalten, dazu die Umbenennung der Typen.
  - Prüfung: standard · Entscheidung unter `## Comments`, Folgeticket angelegt · manual

## Comments
