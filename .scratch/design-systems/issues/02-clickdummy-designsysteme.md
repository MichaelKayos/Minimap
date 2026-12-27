# 02: Clickdummy Designsysteme

**What to build:** Clickdummy unter `prototype/design-systems/main.ts` (Clickdummy-Werkbank, echte Komponenten, Fake-Daten) nach D1–D24.

**Type:** prototype

**Blocked by:** 01

**Status:** resolved

Bezug: [Spec](../spec.md), `docs/howto/clickdummy.md`

## Abnahmekriterien

- [x] Abschnitt „Designsysteme“ in der linken Seitenleiste des Studios mit „Standard“, Zahl verknüpfter Prototypen, „Tokens ungültig“ und „nicht eingerichtet“ (D13, D14).
- [x] Designsystem als Tab mit Musterseite und seiner Session in der rechten Seitenleiste (D7, D9).
- [x] Plus mit „Aus Beschreibung“, „Aus dem Projekt ableiten“, „DESIGN.md importieren“, „Duplizieren“ (D8); „Verknüpfen“/„Importieren“ einer vorhandenen DESIGN.md (D13).
- [x] Prototyp mit „Designsystem geändert“, „Übernehmen“ und „Ignorieren“ (D17); „Tokens warten“ (D23); „Im Worktree geändert“ (D22).
- [x] „Auf alle übernehmen (n)“ mit „Wartet“ und „Keine Session“ (D18).
- [x] Auswahl „Designsystem“ im Ideenschritt, „Designsystem zu groß“ (D12, D19).
- [x] Löschdialog mit Umhängen verknüpfter Prototypen; Standard nicht löschbar (D15).
- [x] Status immer als Wort, keine Erklärtexte; bei 1280, 1030 und 700 px geprüft.
- [x] Review-Entscheidungen D27–D36: Vorschau vor Übernehmen mit Ergebnis, erste Verknüpfung „geändert“, „Session starten …“ bei fehlender Musterseite, Rückgängig nach Ignorieren, einklappbarer Abschnitt mit „Alle anzeigen“, zweizeilige Designsystem-Zeilen.

## Comments

- 2026-12-18: Runde 1 gebaut: [README](../prototype/design-systems/README.md), `npm run clickdummy -- design-systems/design-systems`. Geprüft in Bildern bei 1280, 1030 und 700 px (start, geaendert, beschreibung, einrichten, loeschen, idee, idee&zugross, start&last&ungueltig&worktree); durchgeklickt noch nicht. Wartet auf die Durchsicht des Nutzers.
- 2026-12-18: Runde 2: Impeccable-Review (zwei Agenten, 22/40, 40 Befunde: 8 P1, 25 P2, 7 P3; Detektor ohne Befund in den Entwürfen, alle Treffer in der Gastseite). Verbesserungs- und Polierdurchgang: Vorschau vor Übernehmen, Session und „n geändert“ an Designsystemen, einklappbarer Abschnitt mit „Alle anzeigen“, sortierte Prototypen mit „Übernehmen“ je Zeile, Rückgängig nach Ignorieren, Reiter mit Pfeiltasten, Tastaturmenü, Dialoge mit Fokus im ersten Feld, aktueller Wert vorgewählt, Ordner und Session im Löschdialog. Offene Fragen R1–R9 in der Spec. Geprüft in Bildern bei 1280, 1600 und 700 px; durchgeklickt noch nicht.
- 2026-12-18: Review-Interview: R1–R10 angenommen, als D27–D36 in der Spec. D32 (Zustand an `StudioPrototypeRow`) zeigt der Clickdummy nicht, weil er die echte Komponente nutzt; das gehört in den Bau.
- 2026-12-18: Vom Nutzer abgenommen; Bau-Tickets 03–13 angelegt.
