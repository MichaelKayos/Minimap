---
stage: verify
---
# 31: `update` lehnt schreibgeschützte Dateien ab; der Editor speichert mit einem Aufruf

**What to build:** update lehnt schreibgeschützte Dateien ab; der Editor speichert mit einem Aufruf.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 3.1, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; architecture/90; Review 5.1. **Was:** `files.update` gibt `read-only` zurück, wenn die Datei selbst schreibgeschützt ist, nicht erst das Laufwerk. Heute fragt `saveFile` (`src/main/explorer/save.ts`) vorher `mayChange`; die Frage entfällt, das Speichern im Editor ist genau ein Aufruf von `update`. Die Bedeutung von `read-only` am Port (`src/main/ports/environment-files.ts`) nennt beide Fälle. Text und Verhalten in der Oberfläche bleiben.

## Abnahmekriterien

- [x] `saveFile` ruft außer `update` keine Methode des Ports, die den Zustand der Datei liest (Suche).
- [x] Die Konformität (`fixtures/files/`) hat einen Fall „Datei schreibgeschützt“ mit `read-only`; der echte Adapter und `memoryFiles` bestehen ihn.
- [x] Der vorhandene Test „schreibgeschützt“ für das Speichern läuft ohne inhaltliche Änderung grün. Mit dem neuen Satz „Die Datei oder das Laufwerk ist schreibgeschützt.“ (Entscheidung vom 10.12.)

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt (Branch `pol/dateien-31`). Änderung: `updateText` (`adapters/node-files/update.ts`) fragt per `stat` vor `change`, ob die vorhandene Datei schreibbar ist, sonst `read-only` (eine Methode mehr im `Pick`). `saveFile` ruft nur noch `update` (`mayChange` entfällt, hatte keinen anderen Aufrufer). Port-Doku nennt beide Fälle. `memoryFiles` hat ein kleines `stat` und einen zweiten Parameter `readOnly`; der Läufer der Konformität nimmt Fälle mit Modus `444` für den Fake auf. Neuer Fall „update lehnt eine schreibgeschützte Datei ab“ in `fixtures/files/conformance-cases.json` (skipOn win32).
  - Abweichung (mit dem Koordinator abgestimmt): `read-only` trägt jetzt Datei und Laufwerk. Der Katalogtext `failures.save.readOnly` heißt „Die Datei oder das Laufwerk ist schreibgeschützt.“ / „The file or the drive is read-only.“ Dadurch erwarten `save.test.ts` (schreibgeschützte Datei) und `save-abort.test.ts` (EROFS) diesen Satz: Kriterium 3 gilt nur mit angepasstem erwarteten Satz. `noPermission` bleibt für `denied`/`locked`.
  - Stand: Kriterium 1 erfüllt (`saveFile` ruft am Port nur `update`; `files.kind`/`resolve` nur nach einem Fehler für die Meldung), Kriterium 2 erfüllt (Node-Adapter und `memoryFiles` bestehen den Fall), Kriterium 3 mit der Abweichung erfüllt. Nicht abgehakt.
  - Geprüft: `typecheck`, `lint`, `quality:change` (keine Befunde), `vitest` für `tests/unit/main` und `tests/unit/shared` (216 Dateien, 2647 Tests grün). Nicht geprüft: Windows (Schreibschutz-Attribut), `npm run check`, E2E.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Kriterien 1 und 2 erfüllt (`kind`/`resolve` nur im Fehlerfall für die Meldung). Kriterium 3 nicht wörtlich: Der Satz in Test und Oberfläche lautet jetzt „Die Datei oder das Laufwerk ist schreibgeschützt.“, weil Datei und Laufwerk denselben Grund `read-only` haben. Bleibt in der Spalte, bis entschieden ist, ob der neue Satz gilt (Interview nach Welle 5).
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: Der neue gemeinsame Satz für `read-only` gilt: „Die Datei oder das Laufwerk ist schreibgeschützt.“ / „The file or the drive is read-only.“ Kriterium 3 ist damit erfüllt; für die Release-Notes. Den Fall unter Windows zieht [dateien/32](32-schreibgeschuetzt-unter-windows.md) nach (Plan Politur, Paket 6.14). In die Prüfspalte.
