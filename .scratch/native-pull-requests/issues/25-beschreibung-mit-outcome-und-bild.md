---
stage: verify
---

# 25: PR-Beschreibung mit Outcome und Bild zuerst

**What to build:** Die Beschreibung eines Pull Requests sagt oben in Alltagssprache, was gebaut wird, was es bringt und welcher Outcome erreicht werden soll, zeigt danach ein Bild und hält Details für Reviewer knapp darunter.

**Type:** task

**Blocked by:** None

**Status:** claimed

## Abnahmekriterien

- [x] `PULL_REQUEST_TEMPLATE.md` beginnt mit Was, Nutzen und Outcome, danach folgt das Bild; ohne Bild bleibt kein Platzhalter.
  - Prüfung: standard · Neuer Datensatz aus der Vorlage zeigt die drei Zeilen und keinen leeren Bildabschnitt · studio
  - Beleg: befehl · `pr-record.mjs --new` mit der Vorlage: vier leere Zeilen, kein Kommentar, kein Bildabschnitt; `pr-record.test.ts` bestanden · a1378f303
- [x] Änderungen und Prüfung stehen eingeklappt und knapp darunter; Tickets, „Von Hand prüfen“ und „Offen“ bleiben sichtbar.
  - Prüfung: standard · GitHub stellt die Beschreibung des eigenen PRs so dar · manual
  - Beleg: manuell · PR 371 auf GitHub ohne Anmeldung geöffnet: Bild sichtbar, beide Teile zugeklappt, Tickets, „Von Hand prüfen“ und „Offen“ offen · a1378f303
- [x] Die Skills, die Beschreibungen schreiben, erzeugen diese Form und halten sie aktuell.
  - Prüfung: review · `start-pr`, `update-pr`, `prepare-pr-review`, `ready-for-feedback-pr` und `idea` folgen der Vorlage · manual
  - Beleg: manuell · Skills gelesen und angepasst; `idea.test.mjs` bestanden (die Vorlage mit „Was“ gefüllt) · a1378f303
- [x] Ein Befehl legt ein Bild außerhalb der Branches ab und gibt den Verweis aus; das Bild bleibt nach dem Löschen des Branches abrufbar und vergrößert keinen Klon.
  - Prüfung: standard · Unit-Test gegen ein Bare-Repository, Abruf der Adresse ohne Anmeldung · studio
  - Beleg: test · `pr-image.test.ts` gegen ein Bare-Repository bestanden; Adresse antwortet ohne Anmeldung mit 200 image/png, `git fetch` holt den Verweis nicht · a1378f303
- [x] App und Skripte lesen Tickets, ID und offene Punkte aus der neuen Form.
  - Prüfung: standard · Tests zu Datensatz und App mit der Vorlage · studio
  - Beleg: test · `pr-record.test.ts`, `records.test.ts` und `ueberblick.test.ts` bestanden · a1378f303

## Comments

- 2026-12-24: Wunsch des Nutzers: „Unsere PRs sind häufig eine Wall of Text, es ist manchmal schwer den outcome zu erfassen. Wenn möglich sollte der PR auch um Screenshots der Clickdummies oder sonstiger Visualisierungen ergänzt werden.“
- 2026-12-24: Gebaut in [PR 371](https://github.com/MichaelKayos/Minimap/pull/371). [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51639913992) auf `a1378f303`, danach nur `main` eingemergt. Lokal bestanden alle Tests von `npm run check:fast -- origin/main` und `npm run check:push`.
- 2026-12-24: Ein früherer `check:fast` war rot: `HookTimeoutError` in `StudioPersonas.test.ts` und drei unbehandelte Fehler aus `PrList.vue` während `use-follow-language.test.ts`. Beide Dateien bestanden allein und im nächsten vollen Lauf; der Branch ändert keine von ihnen.
- 2026-12-24: Grenzen: Dass das Bild das Löschen des Branches übersteht, folgt aus dem eigenen Verweis und zeigt sich erst beim Merge. Minimap zeigt Beschreibungen als reinen Text, Bild und eingeklappte Teile erscheinen dort als Quelltext.
- Von Hand nachprüfen: Liest sich PR 371 so, wie gewünscht?
