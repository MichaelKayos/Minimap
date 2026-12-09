---
stage: verify
---

# 50: Epics anlegen und Features zuordnen

**What to build:** In der Feature-Übersicht lassen sich Epics anlegen, bearbeiten und löschen und Features einem Epic zuordnen oder direkt in einem Epic anlegen.

**Type:** task

**Blocked by:** 49

**Status:** ready-for-agent

Entscheidungen 10, 11, 17, 18 und 21 in [`../spec.md`](../spec.md), „Epics (Ticket 48)“.

## Abnahmekriterien

- [x] „Neues Epic“ steht in der Übersicht neben „Neues Feature“ und legt einen Eintrag in `epics` an (Titel, optional Beschreibung). Die ID entsteht aus dem Titel nach Entscheidung 17, bei Kollision mit `-2`, `-3` …, und ändert sich danach nie.
- [x] Im geöffneten Epic ändert „Epic bearbeiten“ Titel und Beschreibung, ohne eine `spec.md` anzufassen.
- [x] Löschen fragt nach („n Features kommen zurück in die Übersicht, ihre Tickets bleiben unverändert“), entfernt den Eintrag aus `epics` und die Zeile `epic:` aus den `spec.md` seiner Features, sonst nichts. Scheitert eine `spec.md` (inzwischen geändert), nennt das Board das Feature; der Eintrag ist trotzdem entfernt.
- [x] „Feature bearbeiten“ und „Neues Feature“ haben ein Feld „Epic“ mit „Kein Epic“, den Epics in ihrer Reihenfolge und „Neues Epic …“ (Titel, optional Beschreibung, im Dialog). Im geöffneten Epic ist es bei „Neues Feature“ vorbelegt.
- [x] Das geöffnete Epic hat neben „Neues Feature“ immer „Features zuordnen …“ (Mehrfachauswahl mit Suche, scrollender Liste, „Ohne Epic“ offen und anderen Epics zugeklappt, Entscheidung 21); das ⋯-Menü der Epic-Karte bietet Öffnen, Neues Feature darin, Features zuordnen, Epic bearbeiten und Epic löschen (Entscheidung 18).
- [x] Das Kontextmenü der Feature-Karte hat „Epic …“ mit demselben Auswahldialog, im geöffneten Epic zusätzlich „Aus Epic entfernen“. Alles ist per Tastatur bedienbar.
- [x] Das Board ändert dabei nur die Zeile `epic:` und lässt `title`, `description` und den Rest der Datei unverändert; ein Feature ohne `spec.md` bekommt eine mit Titel und Beschreibung. Schreiben nach `workflow.json` folgt dem Schutz gegen gleichzeitige Änderungen wie heute.
- [x] Texte auf Deutsch und Englisch; `npm run check` ist grün.

## Comments

### Umsetzung, 9. Dezember 2026

`npm run check` grün (423 Testdateien, 4481 Tests, 31 übersprungen). Umgesetzt mit einem Subagent (Sonnet).

- Main: `assignEpic` in `src/main/workflow/write.ts` ändert nur die Zeile `epic:` (`setSpecEpic`) mit dem Hash des gelesenen Stands; ohne `spec.md` entsteht eine aus `featureSpecMarkdown`. `createFeature` und `editFeature` nehmen `epic` (fehlt: Zeile bleibt, `''`: entfernt). IPC `assignEpic` in `src/shared/contract/workflow.ts`.
- Renderer: `stores/workflow-epics.ts` (anlegen, ändern, löschen, zuordnen, ID), Dialoge `EpicFormDialog.vue` (neu, eintragen, bearbeiten), `EpicDeleteDialog.vue`, `EpicPickerDialog.vue`, `AssignFeaturesDialog.vue` (Entscheidung 21), `EpicField.vue` in den Feature-Dialogen, `EpicRow.vue` (Karte mit ⋯-Menü), Knöpfe auf der Epic-Seite und „Neues Epic“ im Kopf.

Abweichungen und Grenzen:

- Löschen läuft im Renderer: erst die Konfiguration ohne den Eintrag über das bestehende `saveConfig` (Schutz gegen gleichzeitige Änderungen), dann `assignEpic('')` je Feature. Scheitert die Konfiguration, wird keine `spec.md` angefasst; scheitert eine `spec.md`, nennt der Hinweis das Feature. Die Tests sind darum geteilt (Main: `spec.md`-Hälfte, Store: Konfiguration und Kollisionen).
- Feld „Epic“ und „Epic …“ im Menü erscheinen auch ohne Epics, damit sich das erste Epic im Dialog anlegen lässt (der Clickdummy blendet sie dann aus). „Features zuordnen …“ steht auch bei leeren und nicht eingetragenen Epics.
- Hinweise außerhalb des Boards laufen über den Fensterhinweis und verschwinden nach 10 s, auch der über ein teilweise gescheitertes Löschen.
- Im Löschdialog hat „Abbrechen“ den Fokus.
- Zwei Zuordnungen kurz nacheinander können einmal „geändert“ melden, weil der neue Hash erst mit dem nächsten Stand kommt.

Nicht geprüft: Sichtprüfung nur teilweise (Übersicht, ⋯-Menü, Dialoge Zuordnen, Bearbeiten, Löschen, Auswahl im Browser-Modus); „Neues Epic“, Epic-Seite und Feld „Epic“ in den Feature-Dialogen nicht im Detail, schmale Breite und macOS nicht. Löschen nicht durch den echten Hauptprozess, nur Unit-Tests. E2E und Web-Rauchtest liefen nicht.
