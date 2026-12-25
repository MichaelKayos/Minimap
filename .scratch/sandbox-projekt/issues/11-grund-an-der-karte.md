---
stage: verify
---

# 11: Grund an der Karte „Nicht gelöscht“

**What to build:** Die Karte einer Sandbox, die sich nicht löschen ließ, nennt den Grund aus der Markierung.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Die Markierung hält den Grund, `OrphanedSandbox.notDeleted` gibt nur Ja oder Nein weiter.

## Abnahmekriterien

- [x] Jeder Grund, den die Markierung kennt, steht kurz an der Karte, deutsch und englisch
  - Prüfung: standard · Komponententest je Grund · studio
  - Beleg: test · `StartPage.orphans.test.ts`, ein Fall je Grund, grün · a33917061
- [x] Der Grund kommt als Wert aus einer geschlossenen Menge zur Oberfläche, nicht als Text
  - Prüfung: review · Vertrag und Katalog gelesen · manual
  - Beleg: manuell · `OrphanedSandbox.notDeleted` und `sandbox.orphan.notDeletedReason` gelesen
- [x] Bei schmaler Karte bleibt der Text lesbar
  - Prüfung: standard · Ansicht bei 560 und 700 px · studio
  - Beleg: screenshot · [560 px](../bilder/14/karte-560.png), [700 px](../bilder/14/karte-700.png) · a33917061

## Comments

**Umgesetzt.** `OrphanedSandbox.notDeleted` trägt den Grund aus der geschlossenen Menge (`NOTED_REFUSALS`), der Vertrag prüft ihn, die Texte stehen unter `sandbox.orphan.notDeletedReason`. Fehlt er, ist die Sandbox nur verwaist.

- `foreign-writer` heißt „War vielleicht in Benutzung“: Der Grund gilt auch, wenn sich eine Liste nicht lesen ließ. Steht daneben schon „Vielleicht in Benutzung“, entfällt er. `failed` heißt „Unbekannter Fehler“: So ist klar, dass weder Benutzung noch eine Sperre schuld war.
- Tests: `StartPage.orphans.test.ts` je Grund, dazu `orphans.test.ts` für den Weg aus der Markierung.
- Angesehen in einem Wegwerf-Clickdummy mit der echten Startseite: 560 und 700 px (deutsch, 560 auch englisch), je Grund. Die Angaben brechen um, nichts ist abgeschnitten oder läuft über. Nicht in der laufenden App geprüft.
