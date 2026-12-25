# 21: Anbieter lesen: Kontingente, Vorgaben, Konten und Ollama

**What to build:** Fenster, CLI und Agenten lesen Kontingente, Vorgaben und Angebote der Anbieter, die eingetragenen Konten und den Zustand von Ollama.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 23

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 119, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (11): `providers.quotaIds`, `providers.quota`, `providers.preferences`, `providers.executable`, `providers.targets`, `providers.offer`, `accounts.list`, `accounts.check`, `accounts.loginOptions`, `ollama.status`, `ollama.prompt`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-anbieter-kosten.md), Gruppe PL1. `accounts.check` antwortet heute nur über `accounts.changed` und wird ein Strom. `providers.executable` und `accounts.check` tragen im Vertrag kein `reads`, lesen aber nur. `ollama.prompt` gehört fachlich zu `sessions.read` (Befund H3), bleibt aber ein Ticket dieses Bereichs. In keiner Gruppe stehen `accounts.closeLogin` und `accounts.chooseFolder` (fensterprivat) und `costs.exportCsv` (bleibt beim Fenster, E119). Nur nach Name, Schema und Route eingeordnet sind `providers.quota`, `quotaIds`, `targets`, `offer`, `accounts.check` und `accounts.loginOptions`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] Konten sind ab `see` lesbar (E119). Keine Antwort trägt E-Mail, Kontokennung, Schlüssel oder Token; der Kopf des Vertrags `accounts` nennt das Lesen nicht mehr als Sache nur des Fensters.
  - Prüfung: critical · Test sucht E-Mail, Kennung und Geheimnisse in den Antworten; Test mit `external` ab `see` · manual
- [ ] Die Operationen, die keine Umgebung brauchen, gelten für das Profil und antworten auch ohne offene Umgebung (E80): `providers.quotaIds`, `quota`, `executable`, `targets`, `accounts.list`, `check`, `loginOptions` und `ollama.status`.
  - Prüfung: standard · Test gegen einen Kern ohne offene Umgebung · manual
- [ ] `ollama.prompt` liefert als Operation nur den Prompt einer Session im Ordner des Aufrufers (23); `providers.preferences` und `providers.offer` antworten mit der Richtlinie dieses Ordners.
  - Prüfung: critical · Test mit zwei Ordnern · manual

## Comments
