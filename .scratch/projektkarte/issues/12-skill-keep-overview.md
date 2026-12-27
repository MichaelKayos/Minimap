---
stage: verify
---

# 12: Skill `keep-overview`

**What to build:** Ein Skill legt die Dokumente des Überblicks an, hält sie aktuell und beantwortet „Ich habe den Überblick verloren“ mit einer Kurzfassung, einem Bild und höchstens drei Fragen, deren Antworten in der Roadmap landen.

**Type:** task

**Status:** claimed

**Blocked by:** 10, 11

**Anforderungen:** A6, A7

Plan: [Überblick behalten](../specs/ueberblick-behalten.md)

## Abnahmekriterien

- [x] Auf „Ich habe den Überblick verloren“ antwortet er mit Stand, Bild und höchstens drei Fragen; jede Antwort steht danach mit Datum in der Roadmap.
  - Beleg: manuell · zweite Erprobung, Agent ohne Vorwissen: Satz, Bild, drei Fragen; gespielte Antworten mit Datum und Konto eingetragen · f63c2a9ff
- [x] Er schreibt ein Thema mit Quellen und Bild und bringt ein veraltetes wieder in Einklang mit dem Code.
  - Beleg: commit · `docs/ueberblick/themen/von-der-idee-bis-fertig.md` · d37aa5df6
  - Beleg: manuell · zweite Erprobung, Agent ohne Vorwissen: zwei absichtlich falsche Sätze eines veralteten Themas gefunden und berichtigt, `pruefen` danach sauber · f63c2a9ff
- [x] Er setzt nie von sich aus das Datum einer Entscheidung.
  - Beleg: manuell · zweite Erprobung, Agent ohne Vorwissen: was unbeantwortet blieb, blieb Vorschlag · f63c2a9ff
- [x] Ein Agent ohne Vorwissen beantwortet die Frage des Nutzers aus Roadmap und Kommando; er öffnet höchstens die wenigen Tickets, die das Kommando nennt.
  - Beleg: manuell · dritte Erprobung, frische Session nur mit dem Satz „Ich habe den Überblick verloren“: kein Ticket geöffnet, 7 Beschreibungen von Pull Requests gelesen · f770e8d17

## Comments

- 2026-12-24: gebaut in [PR 359](https://github.com/MichaelKayos/Minimap/pull/359). `CI grün` auf d37aa5df6 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51575920859)). Bleibt in Arbeit, weil die Belege fehlen:
  - Antworten des Nutzers sind noch nicht in der Roadmap gelandet.
  - Ein Thema ist geschrieben, ein veraltetes aber noch nicht nachgezogen.
  - Die nach der Erprobung geänderte Fassung hat noch kein Agent benutzt.
- 2026-12-24, Luis85: Kriterium 4 gelockert; einzelne genannte Tickets darf der Skill öffnen.
- 2026-12-24: zweite Erprobung mit einem Agenten ohne Vorwissen, in einem eigenen Klon, mit gespielten Antworten. Die echten Antworten von Luis85 aus dem Gespräch vom selben Tag stehen ebenfalls in der Roadmap; sie wurden im Gespräch eingetragen, nicht durch einen Lauf des Skills.
- Kriterium 4 bleibt offen: Der Agent öffnete 6 Tickets und 44 Beschreibungen von Pull Requests, weil das Kommando für ältere Merges nur Titel nannte. Seit 7e03cb1e6 liefert es die Beschreibungen mit; das ist nicht erneut erprobt.
- Nicht geprüft: ob der Satz „Ich habe den Überblick verloren“ den Skill von selbst auslöst.
- 2026-12-24: dritte Erprobung auf f770e8d17 mit `claude -p` und nur lesenden Rechten. Der Satz löste den Skill von selbst aus; die Antwort hatte Satz, Bild, das Neue und drei Fragen. Damit ist Kriterium 4 belegt und die offene Prüfung darüber erledigt.
