---
description: "Wie sieht die v1-Spezifikation von Minimap aus, die alle Entscheidungen der Karte zusammenfasst?"
---

# 06: Spezifikation zusammensetzen

**Früher:** `session-app/13`

Map: [Session-App (Minimap)](../specs/session-app-map.md)

**Type:** task

**Status:** resolved

**Blocked by:** 01, 02, terminal/01, app-rahmen/01, dateien/01, architecture/01, architecture/02, architecture/03, infrastructure/02, infrastructure/01, architecture/02, architecture/03

## Question

Alle Entscheidungen der Karte stehen fest. Wie sieht die v1-Spezifikation von Minimap als eine Datei unter `.scratch/sessions/specs/session-app.md` aus?

Zu tun:
- Aus den Antworten aller geschlossenen Tickets und dem [Fenster-Layout-Prototyp](../prototype/session-app/PROTOTYPE-fenster-layout.html) eine zusammenhängende Spezifikation schreiben, mit den Begriffen aus [GLOSSARY.md](../../../GLOSSARY.md).
- Nichts neu entscheiden. Taucht beim Schreiben eine Lücke oder ein Widerspruch auf, als neues Ticket auf der Karte festhalten statt still zu entscheiden.
- Die Out-of-scope-Liste der Karte als Abschnitt „Nicht in v1“ übernehmen.

## Answer

- Die Spezifikation steht in [spec.md](../specs/session-app.md): 12 Abschnitte, von Technik und Datenquellen über Fenster, Kachel, Statusfarben, Neue Session, Explorer und Bedienung bis „Vor dem Bau prüfen“ und „Nicht in v1“ (aus Out of scope).
- Nichts neu entschieden. Drei Lücken sind in der Spec mit ⚠️ markiert und als Tickets angelegt:
  - [Wie benennt die App eine Session um?](07-umbenennen.md): technischer Weg fehlt.
  - [Woran erkennt die App den Status eines Subagents?](08-subagent-status.md): nur die Anzahl hat eine Quelle.
  - [Was zeigt eine Kachel?](09-kachel-inhalt.md): Live-Ausschnitt ohne offenes Terminal, Kennzeichen „extern“ neben dem Ort, Knöpfe auf der Kachel.
- Die Prüfpunkte aus [Regeln für fremde, laufende Sessions](03-uebernahme-regeln.md) und [Dialog „Neue Session“](04-dialog-neue-session.md) stehen in Abschnitt 11 „Vor dem Bau prüfen“.
