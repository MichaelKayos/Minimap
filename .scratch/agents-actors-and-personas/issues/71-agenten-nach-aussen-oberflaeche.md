# 71: Agenten nach außen in Profil und Einstellungen › Ordner

**What to build:** Im Profil eines Agenten ein Abschnitt „Für Agenten-Werkzeuge“ mit je Ziel Datei, Zustand als Wort und Knopf; in Einstellungen › Ordner eine Zeile je Agent.

**Type:** task

**Blocked by:** 70, setup-onboarding/06

**Status:** ready-for-human — Clickdummy zuerst

Plan: [Agenten nach außen](../specs/agenten-nach-aussen.md) · G11, G15 · Profilseite der Inbox, Einstellungen › Ordner (`SettingsEnvironmentFile.vue`), Diff-Dialog `McpProjectDiff.vue`

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Clickdummy mit dem Skill `ui-clickdummy`, im Ausschnitt (Profil und Abschnitt Ordner), abgenommen.
  - Prüfung: review · Clickdummy-Runde mit dem Nutzer · manual
- [ ] In Einstellungen › Ordner die Zeile „Agenten für Werkzeuge“ mit der Zahl je Zustand und „Alle speichern …“ (G11).
  - Prüfung: standard · Komponententest · manual
- [ ] Bei Codex und `read-only` steht „Rechte nicht übertragbar“.
  - Prüfung: standard · Komponententest · manual
- [ ] Zustand immer als Wort; Knöpfe „Für Agenten-Werkzeuge speichern …“, „Aktualisieren …“, „Entfernen …“ öffnen erst den Diff.
  - Prüfung: standard · Komponententest · manual
- [ ] Texte nur aus dem Katalog, deutsch und englisch, ohne erklärende Hinweissätze.
  - Prüfung: standard · Lint `feste-texte` · manual
- [ ] Filter der Einstellungen findet die Zeilen.
  - Prüfung: standard · Test des Filterindex · manual

## Comments

20.12.2026 · Person: Erst die Clickdummy-Runde mit dem Nutzer (Kriterium 1); nach der Abnahme wird das Ticket `ready-for-agent`.
