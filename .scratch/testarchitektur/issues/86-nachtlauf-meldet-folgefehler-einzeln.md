# 86: Der Nachtlauf meldet einen Folgefehler als über hundert Issues

**What to build:** „Nachtlauf melden“ legt je gescheitertem Fall ein Issue an. Am 2026-12-19 wurden daraus etwa 130 Issues, 115 davon mit derselben Meldung „electron.launch: Process failed to launch!“ hinter einer einzigen Ursache (testarchitektur/82). Dazu brach `fail-fast` nachts die übrigen Teile eines Systems ab: Ihre Fälle blieben ungesehen, und der abgebrochene Teil kam als eigener Fall dazu (#160).

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [x] Fünf oder mehr neue Fälle mit derselben Meldung in einem Lauf ergeben ein Issue mit der Liste der Fälle; ein weiterer Lauf mit derselben Meldung ergänzt es als Kommentar.
  - Prüfung: standard · `tests/unit/scripts/nachtlauf.test.ts` · manual
- [x] Mit den Artefakten der Läufe vom 2026-12-19 plant der Melder wenige Issues statt über hundert.
  - Prüfung: standard · Probelauf `melden.mjs --dry-run` unter `## Comments` · manual
- [x] Nachts laufen alle Teile der E2E zu Ende (`fail-fast` nur außerhalb des Zeitplans).
  - Prüfung: standard · `tests/unit/scripts/ci-workflows.test.ts` · manual
- [x] Scheitert ein Start, weil eine frühere Instanz das Testprofil hält, nennt die Meldung diese Instanz.
  - Prüfung: standard · Probe gegen eine laufende Instanz · manual
- [ ] Der nächste rote Nachtlauf legt höchstens eine Handvoll Issues an.
  - Prüfung: standard · Issues mit dem Label `nachtlauf` · manual

## Comments

- 2026-12-20: Umgesetzt:
  - `scripts/lib/nachtlauf.mjs`: `planIssues` bündelt neue Fälle nach ihrer Meldung ohne Zahlen (`messageSignature`), ab `GROUP_MIN` (5) zu einem Issue mit dem Schlüssel aus der Meldung, Abschnitt „Fälle“; Fälle mit eigenem offenen Issue bleiben dort. Das Format („Was passiert“, „Läufe“) liest `npm run nachtlauf:tickets` wie bisher.
  - Probelauf mit den echten Artefakten: Electron E2E 50454544829 von 31 auf 3 Änderungen, Flake-Lauf 50462009922 von 123 auf 6; beide Kaskaden landen im selben Issue (gleiche Meldung, gleicher Schlüssel).
  - `electron-e2e-plattform.yml`: `fail-fast: ${{ github.event_name != 'schedule' }}`.
  - `tests/e2e/support/profile-holder.mjs`: ergänzt „Process failed to launch!“ um die Prozesse, deren Befehlszeile das Testprofil nennt (geprüft gegen eine laufende Instanz und ohne).
  - AGENTS.md und `docs/agents/issue-tracker.md` sagten, ein bereiter Pull Request fahre alles; macOS, Windows und der Rauchtest im Browser laufen aber nur nachts oder mit dem Label `alle-systeme` (ADR 0023). Korrigiert.
  - Offen bleibt das letzte Kriterium: Es zeigt sich erst am nächsten roten Nachtlauf.
