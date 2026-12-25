# 18: Projekt-Kit liest Pull Requests aus Azure DevOps

**What to build:** Das Projekt-Kit zeigt auch Pull Requests, die mit Azure DevOps gekoppelt sind (Akten der Fassung 4), mit ihrer Plattform und ihrer Nummer.

**Type:** task

**Blocked by:** 12, 17

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 141

**Anforderungen:** A13

Meilenstein M4. [Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Nachtrag „Stand nach #336“.

Der Parser in `src/shared/pull-request-record.ts` liest Fassung 4 schon. Das Kit lehnt sie in `scripts/project-kit/pull-requests.ts` mit `unsupported-version` ab, weil seine Ausgabe nur GitHub kennt. Dieses Ticket löst damit das letzte Kriterium von [17](17-projekt-kit-pull-requests-workflows-agenten-spur-und-umgebun.md) ab, und der Test dazu ändert sich mit Absicht. Alle anderen Kriterien von 17 gelten weiter, auch die 700 KB.

Eine Akte mit Azure DevOps trägt weder die Zeit des Abgleichs noch Labels: „Abgleich ohne Datum“ gilt dort immer. Nach der Änderung `npm run kit:build` ausführen; `KIT_VERSION` steigt, wenn das Kit schon ausgeliefert ist.

## Abnahmekriterien

- [ ] `prs` zeigt den Stand des letzten Abgleichs mit dessen Datum und nennt als Wort, dass der lebende Stand der Plattform (GitHub oder Azure DevOps) fehlt.
  - Prüfung: standard · Test der Ausgabe · manual
- [ ] `prs`, `pr` und `stand` nennen je Pull Request die Plattform als Wort und die Nummer in deren Form (`#12`, `!12`), als Text und mit `--json`. Ein mit Azure DevOps gekoppelter Pull Request steht nie als „nur im Projekt“ da und nie unter `problems`.
  - Prüfung: standard · Test gegen Akten der Fassungen 3 und 4 unter `fixtures/` · manual
- [ ] Ein Unit-Test unter `tests/unit/shared/` liest Akten der Fassungen 2, 3 und 4 aus `fixtures/` ohne Port und ohne Temp-Ordner; die Tests unter `tests/unit/main/pull-requests/` laufen.
  - Prüfung: standard · Lauf beider Testordner · manual
- [ ] Der Parser liest den Block `azure_devops` und nennt die Plattform (`platform`) statt `github`. Fassung 4 gilt nur mit diesem Block und ohne `github`, die Fassungen 2 und 3 nur ohne ihn; alles andere ist ungültig, nie „ohne Plattform“.
  - Prüfung: critical · Unit-Test je Fall mit Akten aus `fixtures/`, auch mit ungültigem Repository, Nummer und Commit · manual

## Comments

- 2026-12-25: Angelegt nach der Entscheidung der Leitung zu EIN336-5. Die ersten beiden Kriterien kommen aus 17, die letzten beiden aus [12](12-akten-der-pull-requests-rein-lesen-parser-nach-src-shared.md), alle im vollen Wortlaut der Einordnung von #336. Das vierte gilt auch in 12 weiter; hier kommt die Prüfung mit Akten aus `fixtures/` dazu.
