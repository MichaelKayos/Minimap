# 11: Minimap schreibt das Projekt-Kit auf Klick ins Projekt

**What to build:** Das Fenster bietet an, das Projekt-Kit in den Projektordner zu schreiben oder zu aktualisieren, nach einem Diff und nie von selbst.

**Type:** task

**Blocked by:** 17, agenten-zugriff/44

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 63, 94, 141

**Anforderungen:** A13, A23

ADR `0055`. Zustände und Marker wie bei den Skill-Ordnern (`src/shared/workflows/skill/install.ts`).

## Abnahmekriterien

- [ ] Minimap schreibt `.minimap/kit.mjs` nur auf Klick und zeigt vorher den Diff; die Oberfläche kennt die vier Zustände nicht eingerichtet, aktuell, veraltet und abweichend, als Wort.
  - Prüfung: critical · Komponententest; Test: ohne Klick bleibt der Ordner unverändert · manual
- [ ] Eine abweichende Datei überschreibt Minimap nie still; „Entfernen“ löscht nur eine Datei mit dem Marker des Kits.
  - Prüfung: critical · Test mit einer von Hand geänderten Datei · manual
- [ ] Minimap führt ein Kit aus einem Projekt nie aus (E94).
  - Prüfung: critical · Grenztest: kein Modul startet die Datei · manual
- [ ] Das Schreiben ist eine Operation mit dem Merkmal „nur der Mensch“.
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Die Dokumentation sagt, dass die Datei in einem fremden Klon fremder Code ist, und nennt die Formate der Projektdateien; `docs/architecture.md` ist nachgeführt.
  - Prüfung: standard · Abschnitt unter `docs/` · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/`, kein Hinweissatz.
  - Prüfung: review · Live-Prüfung in beiden Sprachen · manual

## Comments

- 2026-12-25 (REL-15): Der Abschnitt unter `docs/` ist angelegt ([projekt-kit.md](../../../docs/projekt-kit.md)): Kopieren von Hand, Beispielaufrufe, der Hinweis auf fremden Code. Für das fünfte Kriterium fehlen dort noch der Weg über den Klick und die Formate der Projektdateien.
