---
stage: verify
---

# 23: Solution Architekt und Integration Manager im Team

**What to build:** Das Team-Skill nimmt die beiden Agenten aus den Pull Requests [#406](https://github.com/MichaelKayos/Minimap/pull/406) und [#396](https://github.com/MichaelKayos/Minimap/pull/396) des Hauptprojekts auf, ohne dass sich Zuständigkeiten überschneiden.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

**Wortlaut des Nutzers (28.12.2026):** „schau dir PRs 406 396 auf dem Hauptprojekt an und bereite dein system darauf vor diese Agenten aufzunehmen“

**Gelesen:** #406 an `37ee9c7b80`, #396 an `69aa8ccc3b`. Beide sind Entwürfe. Ihre Befehle `npm run architektur` und `npm run stapel` liefen in einer Cloud-Session, ihre Tests sind grün (13 und 11).

**So passen sie zusammen**

| Frage | Skill aus dem Pull Request | Im Team |
| --- | --- | --- |
| Wer verteilt Aufträge? | Der Architekt gibt sie selbst an Umsetzer, der Integration Manager an die Umsetzung. | Nur der Delivery Manager. Beide schicken ihm fertige Auftragstexte. |
| Wo steht der Stand? | Eigene Akten unter `.scratch/…/koordination/` | Im Kanal: Stand und Nachrichten, dazu `INTEGRATION.md`. |
| Was heißt „Lieferung“? | Ein Stand aus einem Fork | Jedes fertige Ergebnis. Die Rollenvorlage sagt den Unterschied. |
| Wer führt den Merge? | Delivery Manager für einen Pull Request, Integration Manager für den Stapel | Genauso. Jeder Push auf den Branch eines Pull Requests braucht das Ja des Nutzers. |

**Grenzen:** Ändert kein laufendes Team und nichts an den beiden Pull Requests.

## Abnahmekriterien

- [x] Der Architekt verantwortet das Architekturdokument, prüft regelmäßig und schreibt auf einem eigenen Branch, keinen Code.
  - Prüfung: critical · Test der erzeugten Aufträge · manual
  - Beleg: test · `tests/unit/scripts/product-team.platform.test.ts`, „der Integration Manager kommt mit seiner Akte dazu“
- [x] Der Integration Manager ist ein Zusatz mit eigener Akte; ohne ihn ist der Delivery Manager zuständig.
  - Prüfung: critical · Test der erzeugten Aufträge · manual
  - Beleg: test · `tests/unit/scripts/product-team.platform.test.ts`, „der Integration Manager kommt mit seiner Akte dazu“
- [x] Eine Teamdatei von heute ergibt weiter ein gültiges Team, auch mit nur lesendem Architekten.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/product-team.platform.test.ts`, „eine ältere Teamdatei“
- [x] Beide Vorlagen kommen ohne die neuen Skills aus.
  - Prüfung: standard · Lesen der Vorlagen · manual
  - Beleg: manual · beide Vorlagen nennen die Skills nur unter „falls vorhanden“

## Comments

- Für den, der #406 und #396 mergt: Sie stoßen in `docs/wertstrom/skills.md` und `AGENTS.md` aufeinander. Mit beiden sind es sechs Agenten statt „Five agents“ und 60 Skills statt 59; auch `kanal.md`, `product-manager.md`, `delivery-manager.md` und `package.json` ändern beide.
- Im laufenden Team gibt es schon einen Architekten, und die Session für Remote Control hat einen eigenen Integration Manager. Wer die Rollen dort übernimmt, planen Delivery Manager und Nutzer nach dem ersten Release.
- 2026-12-28, Prüfung des Delivery Managers an 40c7ff8bf7: ein P2, sechs P3, alle behoben. P2: Das Ja des Nutzers galt nur für den Übertrag aus einem Fork. Jetzt braucht es jeder Push auf den Branch eines Pull Requests, in beiden Vorlagen und in der Zeile zum Pushen. Dazu: Rolle ohne `INTEGRATION.md` wird abgelehnt, Umstieg nennt `aufgabe` und den Delivery Manager, der Test prüft auch den Inhalt des Architekten-Auftrags.
