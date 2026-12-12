# 26: Entfernen eines Worktrees löscht nicht verfolgte Dateien bei `status.showUntrackedFiles=no`

**What to build:** Mit `status.showUntrackedFiles=no` in der Git-Konfiguration löschen Aufräumen, „Worktree entfernen …“ und „Erneut versuchen“ nicht verfolgte Dateien ohne Warnung.

**Type:** bug

**Status:** needs-triage

Aus der Produktrecherche RUN-20261212-02 (Lücke GAP-0027, Empfehlung REC-0010, Kandidat BLC-0010), Stand `main` d2399452. Die Wissensbasis liegt git-ignoriert unter `docs/research/product-intelligence/`.

## Was passiert

Mit `status.showUntrackedFiles=no` in der Git-Konfiguration löschen Aufräumen, „Worktree entfernen …“ und „Erneut versuchen“ nicht verfolgte Dateien ohne Warnung.

- Minimaps Prüfung „sauber“ ruft `git status` ohne Überschreibung auf (`STATUS_ARGS` in `src/main/adapters/git-cli/git-cli.ts`, kein `--untracked-files`, kein `-c`). Mit der Einstellung sieht sie nicht verfolgte Dateien nicht und hält den Worktree für sauber.
- Gits eigene Prüfung vor `git worktree remove` ohne `--force` folgt derselben Einstellung (`check_clean_worktree` in `builtin/worktree.c`), entfernt den Worktree also auch.
- Betroffen:
  1. Aufräumen (`src/main/git/worktree-cleanup.ts`): `worktree remove` ohne `--force`, danach `branch -d` oder `update-ref -d`.
  2. „Worktree entfernen …“ (`src/main/git/worktree-remove.ts`): dieselbe Prüfung, dasselbe Entfernen; die Commits des Branches bleiben.
  3. „Erneut versuchen“ nach Zeitlimit (`src/shared/git/timed-out-removal.ts`): `onlyDeletions` sieht nur gelöschte Einträge, weil die nicht verfolgte Datei unsichtbar ist, und ruft `worktree remove --force` auf. `onlyDeletions` ist auch wahr, wenn `status` gar nichts meldet.
- Die Rückfrage (`WorktreeCleanUpDialog.vue`) nennt unter „Geht verloren“ nur ignorierte Dateien, nicht verfolgte nie.
- Nicht betroffen von der Einstellung, aber verwandt: Das Verwerfen eines halb angelegten Worktrees (`src/main/git/incomplete-worktree.ts`) ruft kein `git status` auf, sondern `worktree remove --force` nach Merkern im Speicher. Was ein fremdes Werkzeug dort inzwischen geschrieben hat, geht mit jeder Einstellung verloren.

## Was passieren sollte

Kein Entfernen eines Worktrees verliert nicht verfolgte Dateien unbemerkt, gleich wie Git eingestellt ist. Entweder Minimap verweigert das Entfernen wie ohne die Einstellung, oder die Rückfrage nennt die Dateien unter „Geht verloren“.

Naheliegender Weg: Vor `status` und `worktree remove` die Einstellung pro Aufruf überschreiben, zum Beispiel mit `-c status.showUntrackedFiles=all`; damit verweigert git das Entfernen ohne `--force` wieder. In der Nachstellung reichte das.

## Schritte zum Nachstellen

1. In einem Wegwerf-Repository `git config status.showUntrackedFiles no` setzen.
2. In Minimap einen Worktree anlegen und darin eine neue, nicht ignorierte Datei schreiben, ohne sie zu committen.
3. Den Worktree mit „Worktree entfernen …“ entfernen (oder den Branch mergen und „Aufräumen“).
4. Die Rückfrage nennt die Datei nicht; nach dem Entfernen ist sie weg.

Nachgestellt mit git 2.43.0 unter Linux, nur mit Git-Befehlen, nicht in der App.

## Abnahmekriterien

- [ ] Ein Test mit echtem git (temporäres Repository mit `status.showUntrackedFiles=no`) stellt den Verlust bei Aufräumen und „Worktree entfernen …“ nach, schlägt vor der Behebung fehl und läuft danach durch.
- [ ] Mit der Einstellung entfernen Aufräumen und „Worktree entfernen …“ keinen Worktree mit nicht verfolgten Dateien ohne Rückfrage, und die Rückfrage nennt sie unter „Geht verloren“.
- [ ] „Erneut versuchen“ nach Zeitlimit nimmt `--force` nur, wenn der frische Status keine nicht verfolgten Dateien zeigt, auch mit der Einstellung.
- [ ] Die Schritte zum Nachstellen zeigen den Verlust nicht mehr.

## Comments

- 2026-12-12, aus der Produktrecherche RUN-20261212-02. Offen: Verhalten mit Git for Windows, Apple Git und Git älter als 2.43; eine Repo-eigene `.git/config` wurde nicht getrennt geprüft. Verwandt: nach einem Squash-Merge löschen „Branch löschen …“ und der erneute Versuch nach gespeichertem Plan statt nach frischem Vergleich (ADR 0016 verlangt den Vergleich unmittelbar davor).
