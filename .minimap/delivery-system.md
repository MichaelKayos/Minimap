---
version: "1.4"
---

# Delivery System

Regeln, Skills, Rollen und Vorlagen, mit denen Menschen und Agenten eine Idee bis zur abgenommenen Lieferung bringen. Alles liegt als Dateien im Projekt. Minimap zeigt und bedient dieselben Dateien; nötig ist es dafür nicht. Diese Datei sagt, welche Version hier gilt.

## Was zu Version 1.0 gehört

Version 1.0 ist der Bestand, der am 28. Dezember 2026 im Einsatz war, unverändert, am Commit `ed6621c2ad`.

| Teil | Wo | Umfang in 1.0 |
| --- | --- | --- |
| Regeln | `AGENTS.md`, `docs/agents/`, `DEFINITION_OF_READY.md`, `DEFINITION_OF_DONE.md`, `PULL_REQUEST_TEMPLATE.md` | wie am Commit |
| Wertstrom | `docs/wertstrom.md`, `docs/wertstrom/`, `.minimap/workflows/wertstrom*.bpmn` | Phasen, Gates G1 bis G11, 8 Abläufe |
| Skills | `.claude/skills/`, `.agents/skills/` | 60 für Claude, 5 für Codex |
| Team | Skills `product-team` und `session-channel` mit Rollen, Regeln und Dokumenten | 7 Rollenvorlagen, Kanal über einen Git-Branch |
| Agentenprofile und Startvorlagen | `.minimap/agents/`, `.minimap/templates/` | je 5 |
| Befehle | Projekt-Kit (`packages/project-kit/`), `npm run wertstrom:spur`, `factory`, `lieferweg`, `lagebild`, `ueberblick`, `support`, `werkbank` | Projekt-Kit in Fassung 1 |

Nicht dazu gehören die App, Minimaps eigene Bau- und Testregeln und der Tagesbetrieb eines Teams, also Aufträge, Nachrichten und Stände auf einem Koordinationsbranch.

## Wer wofür zuständig ist

- **Product Owner - Delivery System:** verantwortet das System als Service, stellt aus dem Feedback der Beteiligten neue Versionen bereit und sichert das Zusammenspiel mit Minimap.
- **Delivery Manager:** führt die Arbeit mit der aktuellen Version, ist direkter Kunde des Product Owners und plant dessen Inkremente ein.
- **Agile Coach:** führt mit dem Delivery Manager aus, belegt Verbesserungen und prüft ihre Wirkung.

## Wie eine neue Version entsteht

Am 28. Dezember 2026 zwischen Product Owner, Delivery Manager und Agile Coach abgestimmt, auf Vorschlag des Product Managers:

- **Sofort** ändert das laufende Team Wortlaut, Vereinbarungen und eingetragene Rollen und behebt Fehler. Es meldet das am selben Tag dem Product Owner. Eine Behebung am Befehl braucht einen Test. Prüfregeln und Regeln des Nutzers ändert nur er selbst.
- **Bewährt** sich eine Vereinbarung, kommt sie in die nächste Version und fällt beim laufenden Team weg.
- **Nur mit einer Version** ändern sich Dateiformate, Befehle, Skills und Arten von Rollen.
- **Die Zahl hinter dem Punkt** steigt, wenn niemand etwas tun muss. **Die Zahl davor** steigt, wenn ein Projekt oder ein laufendes Team umstellen muss.
- Jede Version nennt unter „Verlauf“, was neu ist und was beim Umstieg zu tun ist. Ohne diese beiden Angaben gibt es keine Version.

## Verlauf

### 1.4 · noch nicht im Einsatz

- **Solution Architekt:** verantwortet jetzt das Architekturdokument, prüft den Code regelmäßig dagegen und führt einen Verbesserungsplan. Er schreibt Dokumente auf einem eigenen Branch, weiter keinen Code.
- **Integration Manager:** neue Rolle als Zusatz, wenn offene Pull Requests aufeinander aufbauen oder Stände aus einem Fork kommen. Ohne ihn macht das der Delivery Manager.
- Beide nutzen `steer-architecture` und `integrate-stack`, sobald ein Projekt diese Skills hat, und kommen ohne sie aus.
- **Kanal, Fehler behoben:** Schreiben zwei Befehle zugleich in denselben Klon, bricht unter Windows keiner mehr ab. Ein halb geholter Stand wird nachgeholt. Reißt die Verbindung nach dem Ankommen ab, steht nichts doppelt, und im Zweifel nennt der Befehl den Weg zum Nachsehen. Das gilt auch, wenn Git auf dem Rechner nicht Englisch spricht.

**Umstieg:** Ein Projekt muss nichts tun, ein laufendes Team arbeitet unverändert weiter. Die Behebungen am Kanal bekommt es mit `erweitern` und dem neuen Startprompt. Mit `erneuern` gilt für den Architekten der neue Auftrag; dann gehört in seine Rolle in der Teamdatei auch die neue `aufgabe` aus der Vorlage und, damit er schreiben kann, `"schreibt": true`. Den Integration Manager nimmt man genauso auf, zusammen mit `INTEGRATION.md`. Danach brauchen der Delivery Manager und die geänderten Rollen ihren neuen Startprompt vom Nutzer.

### 1.3 · 28. Dezember 2026

- **Dashboard:** Ein Befehl macht aus dem Kanal eine HTML-Seite für den Nutzer: was auf ihn wartet, wer woran arbeitet, jeder Auftrag mit allem, was darauf kam, Entscheidungen und Verlauf. Derselbe Stand des Kanals ergibt dieselbe Seite, kein Modell formuliert etwas.
- **Datenverlust behoben:** Lässt sich eine Datei im Kanal kurz nicht lesen, gilt sie nicht mehr als leer. Bisher konnte der nächste Eintrag ein gemeinsames Dokument überschreiben. Der Befehl zeigt jetzt auch aus einem Unterordner alle Nachrichten.
- **Fortschritt:** `fortschritt` rechnet mit `--commit` für einen festen Stand des Kanals und gibt mit `--json --alles` auch Nachrichten und Dokumente aus.

**Umstieg:** Ein Projekt muss nichts tun. Ein laufendes Team sollte wegen des behobenen Datenverlusts umsteigen: Der Delivery Manager führt `erweitern` aus, danach bekommt jede Session, die in gemeinsame Dokumente schreibt, den neuen Startprompt. Wer das Dashboard baut, braucht nur den Skill in dieser Version. Einen Startprompt für neue Sessions gibt dieser Skill erst aus, wenn der Delivery Manager den Kanal mit `erweitern` erneuert hat.

### 1.2 · 28. Dezember 2026

- **Pause:** `pausieren` und `fortsetzen` halten das ganze Team an und lassen es weiterarbeiten, wo immer seine Sessions laufen. Neue Aufträge gibt es solange nicht, laufende Arbeit bricht nicht ab.
- **Fortschritt:** `fortschritt` zeigt je Rolle, ob sie arbeitet, ruht oder schweigt, was offen oder angenommen, aber nicht geliefert ist und was auf den Nutzer wartet, auch als JSON.

**Umstieg:** Ein Projekt muss nichts tun. Eine Session mit 1.1 wacht bei einer Pause auf und liest, was zu tun ist. Den neuen Startprompt brauchen Leitung und Anlaufstelle zum Anhalten, dazu jede Rolle, die Aufträge verteilt: Mit 1.1 könnte sie das auch in der Pause noch. Damit die Inbox anhalten darf, braucht ihre Rolle in der Teamdatei `"anlaufstelle": true`.

### 1.1 · 28. Dezember 2026

- **Kanal:** `warten` weckt nur noch bei Frage, Auftrag, Antwort und Lieferung. Infos liegen beim nächsten Lesen gesammelt bereit.
- **Version:** Kanal und Aufträge nennen sie. Benutzt eine Session einen anderen Kanal-Befehl als den auf dem Branch, sagt `lesen` das. `prompt` gibt den Startprompt nur noch aus dem Skill und nur geprüft aus.
- **Team:** Delivery Manager und Agile Coach sind so beschrieben, wie der Nutzer sie geklärt hat. Einen Product Owner für das Delivery System gibt es als Zusatz, den der Skill nicht von sich aus vorschlägt.
- **Windows:** Der Kanal-Befehl bricht nicht mehr ab, wenn zwei Befehle im selben Klon zugleich dasselbe Git-Objekt holen.
- **Tickets:** `slice-tickets` fragt bei einem abgelösten Weg, was dabei verloren gehen könnte.
- **Cloud-Sessions:** Rauchtest im Browser und Bilder vom Clickdummy laufen nach Anleitung.

**Umstieg:** Ein Projekt muss nichts tun. Ein laufendes Team arbeitet unverändert weiter. Für den neuen Kanal führt sein Delivery Manager `erweitern` aus (nach `product-team`: `erneuern`), danach gibt der Nutzer jeder Session den neuen Startprompt, und zwar genau die Ausgabe dieses Befehls. Vorhaben, Namen und Aufgaben der Rollen dürfen dabei nur noch eine Zeile Text ohne Backticks sein, höchstens 500 Zeichen. Alle Sessions gleich nacheinander: Wer noch die alten Regeln kennt, schickt Eiliges als Info, und die weckt neue Sessions nicht.

### 1.0 · 28. Dezember 2026

Ausgangsstand. Neu ist nur, dass er eine Nummer hat. Beim Umstieg ist nichts zu tun.
