---
stage: verify
---

# 73: Regel für die Ansage von Fehlern

**What to build:** `DESIGN.md` und die Rezepte nennen, welche Rolle ein Fehlertext trägt; die Regel gilt für neuen und angefassten Code.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Komponenten-Bibliothek des Rahmens](../specs/komponenten-bibliothek.md) · ohne Gate · Entscheidung 11

Unabhängig vom Ausgang der Bibliothek (Entscheidung 11). Nur Doku: Bestehende Stellen ändert das Ticket nicht.

## Abnahmekriterien

- [x] `DESIGN.md` nennt die Regel: Ein Fehler, der eine Aktion des Nutzers beantwortet, trägt `role="alert"`; was im Hintergrund geschieht, trägt `role="status"`; kein Fehlertext steht ohne Rolle.
  - Prüfung: standard · Abschnitt gegen Entscheidung 11 abgeglichen · manual
  - Beleg: commit · DESIGN.md, „The Error Announcement Rule“ · f7e1724df
- [x] `docs/howto/ansicht-im-hauptbereich.md` und `docs/howto/dialog.md` verweisen auf die Regel.
  - Prüfung: standard · Beide Rezepte nennen den Abschnitt · manual
  - Beleg: commit · beide Rezepte · f7e1724df
- [x] Der Kommentar nennt den Ausgangswert, neu gezählt mit Befehl und Datum: Fehlertexte mit `alert`, mit `status`, ohne Rolle (am 24.12.2026: 193, 60, 76).
  - Prüfung: standard · Befehl und Zahlen im Kommentar · manual
  - Beleg: commit · Zählung im Kommentar vom 2026-12-25 · 9b82e546e
- [x] Kein Code unter `src/` ist geändert.
  - Prüfung: standard · `git diff main --stat -- src` ist leer · test
  - Beleg: commit · 61a3aa263 ändert nichts unter src/ · f7e1724df

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „Komponenten-Bibliothek des Rahmens“.
- 2026-12-25, Ausgangswert am Stand `9b82e546e`, gezählt mit `node .scratch/oberflaechen-architektur/research/fehlertext-rollen.cjs`: 342 Fehlertexte in 301 Dateien, davon `alert` 198, `status` 61, ohne Rolle 82, gebunden (`:role`) 1. Von den 82 stehen 16 in einem Element, das eine Rolle trägt. Dasselbe Skript trifft am Stand der Bestandsaufnahme (`73768dd24`) deren Zahlen: 193, 60, 76. Erkannt wird ein Fehlertext am Namen im Ausdruck (Heuristik, Größenordnung).
- 2026-12-25, Ort der Regel: „The Error Announcement Rule“ unter „Rules“ in `DESIGN.md`, gleichlautend in der Langfassung `.impeccable/design-full.md`. Sie sagt dazu, dass die Rolle auch am Element stehen darf, das die ganze Meldung hält (wie in `start/FolderFailure.vue`); das steht so nicht in Entscheidung 11.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei.
