# 58: Hintergrundaufgaben im Reiter Umgebung

**What to build:** Der Abschnitt **Hintergrundaufgaben** im Reiter Umgebung (57): Subagents und Hintergrundbefehle einer Agenten-Session mit Laufzeit und Stoppen, nach dem Befund aus 59.

**Plan:** Entscheidung 6 der [Spec](../spec.md); Abschnitt Hintergrundaufgaben im [Clickdummy](../prototype/umgebung/README.md).

**Type:** task

**Blocked by:** 57, 59

**Status:** needs-info

## Abnahmekriterien

- [ ] Abschnitt **Hintergrundaufgaben**: Subagents und Befehle der Session, laufende zuerst mit Laufzeit und ■ zum Stoppen, beendete mit Statuswort (Fertig, Fehlgeschlagen, Gestoppt). Ohne Aufgaben kein Abschnitt; höchstens vier Einträge, der Rest hinter „n weitere anzeigen“.
- [ ] Die Daten kommen aus dem Snapshot der Session, gelesen mit Valibot; Anbieter ohne Meldung zeigen keinen Abschnitt.
- [ ] Stoppen geht als Aktion mit Ergebnis an die Laufzeit; der Status wechselt erst nach ihrer Bestätigung.

## Comments

2026-12-19: Aus 57 abgetrennt. Heute meldet der Claude-Adapter nur `backgroundTaskId` am Ergebnis eines Befehls (`claude-native/activities.ts`, Status `unknown`); Subagents, laufende Hintergrundbefehle und Stoppen fehlen, Codex ist ungeprüft. Kriterien nach 59 schärfen, dann `ready-for-agent`.
