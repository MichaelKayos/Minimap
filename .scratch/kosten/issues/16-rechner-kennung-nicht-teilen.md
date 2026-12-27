# 16: Rechner-Kennung nicht über Roaming-Profil oder Rechnerkopie teilen

**What to build:** Zwei Rechner sollen nie dieselbe `machineId` der Momentaufnahme haben, auch nicht mit Roaming-Profil unter Windows oder nach Migration oder Wiederherstellung eines Backups.

**Type:** bug

**Blocked by:** 09

**Status:** ready-for-agent

## Was passiert

`machine-label.json` liegt im Electron-Ordner `userData`, unter Windows `%APPDATA%` (Roaming). Zwei Rechner mit Roaming-Profil oder ein kopierter Rechner haben dieselbe `machineId` und Bezeichnung. B hält die Datei von A für die eigene, blendet sie aus, überschreibt sie beim Speichern oder löscht sie als alte eigene Datei. Die Sessions von A fehlen dann in „Team“, bis A wieder speichert.

## Was passieren sollte

Jeder Rechner hat eine eigene Kennung. `machine-label.json` speichert neben der `machineId` den Hostnamen, zu dem sie gehört. Weicht der Hostname beim Lesen ab, legt die App eine neue `machineId` an und behält die Bezeichnung (entschieden 2026-12-19).

## Abnahmekriterien

- [ ] Ein Test stellt zwei Rechner mit derselben gespeicherten Datei und verschiedenen Hostnamen nach und scheitert vor dem Fix.
- [ ] Eine `machine-label.json` ohne gespeicherten Hostnamen (aus der ersten Fassung) bekommt ihn beim nächsten Lesen, ohne neue Kennung.
- [ ] Nach dem Fix verdeckt, überschreibt oder löscht keiner der beiden die Momentaufnahme des anderen.
- [ ] Das Format in `docs/agents/issue-tracker.md` nennt die Regel.

## Comments

- 2026-12-19: Aus dem Ticket-Review von kosten/09.
- 2026-12-19, Triage: bereit für einen Agenten. Entscheidung: neue Kennung, wenn sich der Hostname ändert; `machine-label.json` bleibt im Benutzerdatenordner. Bekannte Grenze: Ein kopierter Rechner, der seinen Hostnamen behält, teilt die Kennung weiter.
