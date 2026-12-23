# 94: Neue Datei in zwei Feldern bleibt neu, bis beide zu sind

**What to build:** Zeigen zwei Felder dieselbe noch ungespeicherte neue Datei (etwa die `AGENTS.md` aus **Hinzufügen** im Reiter Umgebung), endet der Neu-Modus heute in beiden, sobald eines schließt. Das andere Feld liest die Datei dann vom Datenträger, findet sie nicht und verliert den leeren Startzustand. Der Neu-Modus soll enden, wenn das letzte Feld mit der Datei schließt oder die Datei gespeichert ist.

**Type:** bug

**Blocked by:** none

**Status:** needs-triage

## Abnahmekriterien

- [ ] Zwei Felder mit derselben neuen Datei: Schließt eines, bleibt das andere im Neu-Modus mit seinem Inhalt.
  - Prüfung: standard · Komponententest in `tests/unit/renderer/src/components/preview/FilePreview.new-file.test.ts`
- [ ] Schließt das letzte Feld oder wird gespeichert, ist die Datei nicht mehr neu (`useEditingStore().isNewFile`).
  - Prüfung: standard · Unit-Test des Stores

## Comments

2026-12-23: Restpunkt (P2) aus der Integrationsprüfung von native-agent-sessions/57 (Umgebung im Begleitbereich), PR #165. Stelle: `src/renderer/src/composables/use-preview-feed.ts` ruft `forgetNewFile` beim Abmelden des Feldes; der Store kennt nur eine Pfadmenge (`src/renderer/src/stores/editing.ts`), keine Zählung je Feld. Die tiefere Lösung (Neu-Modus im gespeicherten Layout) wurde im Lauf verworfen, weil sie das Layout-Schema in etwa 24 Dateien berührt.
