# SYMPIC – Projektstatus (früher SCENIQ)

> **Für die nächste Session zuerst lesen.** Dieses Dokument ist die Übergabe zwischen Sessions.
> Letzte Aktualisierung: **27.12.2026 – Bildunterschriften, Story-Bild, Songstelle, Story-Reihe (mehrere Fotos), Sicherung**

---

## 0. Kurzfassung

| | |
| --- | --- |
| **Aktuelle Phase** | Phase 1 ✅ · Phase 3 ✅ · Phase 4 ✅ · Phase 5 ✅ – wartet auf den echten Test durch den Nutzer und Freigabe für Phase 6 (Qualität) |
| **Name** | **SCENIQ** (bis 17.11. Arbeitstitel „STORYTUNE“) |
| **Repository** | <https://github.com/eliasab029/SCENIQ> (öffentlich, Branch `main`) |
| **App-Link** | <https://eliasab029.github.io/SCENIQ/> |
| **Plattform** | **Web-App (PWA) im Handy-Browser** – der Nutzer kann nichts installieren (Vorgabe vom 17.11.) |
| **Stack** | Expo SDK 58 (Web-Export) · React Native Web · React 19 · TypeScript 6 · Expo Router 58 |
| **Hosting** | GitHub Pages (kostenlos), automatischer Build per GitHub Actions |
| **Bild-KI** | **Claude (Anthropic)** mit eigenem API-Key des Nutzers, direkt vom Handy aufgerufen (Entscheidung 27.12., E4) |
| **Laufende Kosten** | Hosting 0 €. Pro Foto (Analyse + Songs) mit Sonnet ca. 3–4 Cent, mit Opus ca. 6 Cent, vom Prepaid-Guthaben des Nutzers. Musikdatenbanken kostenlos |

---

## 1. Projektziel

SCENIQ (Arbeitstitel bis 17.11.: STORYTUNE) ist ein persönlicher KI-Musikberater für Instagram Stories:

1. Nutzer lädt ein Foto hoch (Galerie oder Kamera).
2. Optional: gewünschte Wirkung wählen (11 Kategorien + „Überrasche mich“).
3. Eine Bild-KI analysiert Inhalt, Farben, Licht, Ästhetik, Stimmung, Emotion.
4. Ein eigenes Empfehlungssystem kombiniert Bildanalyse + Wirkung + **persönliches Musikprofil** → 5–10 Songs mit individueller Begründung.
5. Feedback (Gefällt mir / nicht / Mehr davon / Nicht mein Stil) verbessert das Profil.

**Kernversprechen:** Gleiches Foto, unterschiedliche Personen → unterschiedliche Empfehlungen.

---

## 2. Technische Architektur

```
┌──────────────────────── Handy-Browser (Safari / Chrome) ─────────────────────┐
│  SCENIQ als Web-App, optional auf dem Home-Bildschirm                        │
│                                                                              │
│  Screens (src/app, Expo Router)                                              │
│     │                                                                        │
│     ▼                                                                        │
│  Features (src/features)                                                     │
│   ├─ analysis   Foto verkleinern → Claude (JSON-Schema) → normalisieren   │
│   │             → als AnalysisRecord in IndexedDB speichern                  │
│   ├─ effects    Wirkungs-Kategorien                                          │
│   ├─ music      Claude schlägt 15 Songs vor → jeder wird in iTunes/MusicBrainz│
│   │             nachgeprüft → nur bestätigte Songs (max. 10) werden gezeigt  │
│   └─ profile    Musikprofil, Feedback, Favoriten                             │
│     │                                                                        │
│     ▼                                                                        │
│  Data (src/data)                                                             │
│   ├─ store      Dokumentenspeicher: IndexedDB (Web) / SQLite (spätere App)   │
│   └─ settings   kleine Einstellungen (AsyncStorage → localStorage im Web)    │
│                                                                              │
│  Spotify: nur Such-Links (open.spotify.com/search/…) – keine API             │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │ verkleinertes Foto (≈1200 px) + Wirkung + Anlass, mit dem API-Key des Nutzers
                ▼
        api.anthropic.com (Claude) → strukturierte Bildanalyse, danach Song-Vorschläge
        itunes.apple.com / musicbrainz.org → Prüfung jedes Songs (kostenlos, ohne Konto)
        ▲ einmaliger Abruf der App-Dateien
        │
  GitHub Pages  ◄── GitHub Actions baut bei jedem Push auf main (deploy-web.yml)
```

**Prinzipien**

- Bildschirme kennen nur Schnittstellen, nie konkrete KI-Anbieter oder Speicher-Technik → beides austauschbar.
- Die Empfehlung liest nur das strukturierte `ImageAnalysis`-Objekt, nie Rohtext einer KI.
- Jede Analyse speichert Quelle (`cloud` | `demo`) und das Modell, das sie erstellt hat → nichts wird als KI ausgegeben, was keine ist.
- **Kein Song wird gezeigt, der nicht in einer Musikdatenbank gefunden wurde.** Titel, Künstler, Jahr, Genre und Cover kommen aus der Datenbank, nur Ansatz und Begründung von Claude. Die Bildanalyse selbst nennt weiterhin keine Songs.
- Der API-Key steht nie im Code oder im Repository (das Repository ist öffentlich). Er liegt nur im Speicher des Handys.
- Der Code bleibt Expo/React Native: Eine echte App für App Store / Play Store ist später ohne Neuschreiben möglich.

---

## 3. Projektstruktur

```
SCENIQ/
├─ PROJECT_STATUS.md            ← dieses Dokument
├─ README.md                    ← App öffnen, GitHub-Einrichtung, Befehle
├─ AGENTS.md                    ← Hinweise für KI-Assistenten (verweist hierher)
├─ app.json / app.config.js     ← Expo-Konfiguration; app.config.js setzt baseUrl aus EXPO_BASE_URL
├─ .github/workflows/deploy-web.yml ← Build + Veröffentlichung auf GitHub Pages
├─ public/                      ← wird unverändert ausgeliefert: Manifest, App-Icons
├─ scripts/build-web.mjs        ← Web-Build + PWA-/iOS-Meta-Tags + 404.html + .nojekyll
└─ src/
   ├─ app/                      ← NUR Routen (jede Datei = ein Bildschirm)
   │  ├─ _layout.tsx            ← Root: Fonts, Splash, Provider, Stack
   │  ├─ (tabs)/_layout.tsx     ← Tab-Navigation mit eigener Tab-Leiste
   │  ├─ (tabs)/index.tsx       ← Start
   │  ├─ (tabs)/history.tsx     ← Verlauf
   │  ├─ (tabs)/favorites.tsx   ← Favoriten
   │  ├─ (tabs)/profile.tsx     ← Profil
   │  ├─ upload.tsx             ← Foto wählen / aufnehmen / Vorschau
   │  ├─ effect.tsx             ← Gewünschte Wirkung + optionaler Anlass
   │  ├─ analyze.tsx            ← läuft die Analyse (Ladeanimation, Fehler, erneut versuchen)
   │  ├─ analysis/[id].tsx      ← Ergebnis: alle erkannten Merkmale, korrigierbar, löschbar
   │  ├─ recommendations/[id].tsx ← Songs zu einer Analyse: suchen, prüfen, anzeigen, neu vorschlagen
   │  ├─ settings.tsx           ← API-Key, Modellwahl, Home-Bildschirm-Hinweis, Speicher, Löschen/Zurücksetzen
   │  └─ taste-profile.tsx      ← Musikprofil in 5 Schritten (auch Ersteinrichtung mit ?next=<Analyse>)
   ├─ components/
   │  ├─ ui/                    ← Designsystem-Bausteine (siehe 4.)
   │  ├─ brand/Logo.tsx         ← Logo-Zeichen + Schriftzug
   │  ├─ analysis/AnalysisRow.tsx ← Eintrag im Verlauf / „Letzte Analysen“
   │  ├─ music/SongCard.tsx     ← Song-Karte: Cover, Ansatz, Begründung, Spotify, Feedback, Favorit
   │  └─ navigation/TabBar.tsx  ← schwebende Tab-Leiste mit zentralem „+“
   ├─ features/
   │  ├─ analysis/types.ts      ← ImageAnalysis (Schema v2) + deutsche Anzeigetexte
   │  ├─ analysis/schema.ts     ← JSON-Schema für Claude + normalizeAnalysis (Bereiche, Längen, Enums)
   │  ├─ analysis/prompt.ts     ← System-Prompt + Nutzertext (Wirkung, Anlass)
   │  ├─ analysis/claude.ts     ← Modelle/Preise, Aufruf, Key-Prüfung, deutsche Fehlermeldungen
   │  ├─ analysis/prepareImage.ts ← verkleinert das Foto (expo-image-manipulator, Web + nativ)
   │  ├─ analysis/repository.ts ← gespeicherte Analysen (IndexedDB) + Hooks
   │  ├─ analysis/draft.ts      ← Foto/Wirkung/Anlass der laufenden Analyse (nur im Speicher)
   │  ├─ music/vocabulary.ts    ← feste Schlagwörter der Bildanalyse
   │  ├─ music/types.ts         ← RecommendedSong, RecommendationSet, 5 Ansätze, songKey, Spotify-Link
   │  ├─ music/recommend.ts     ← Prompt + Schema für Song-Vorschläge, Filter, Ablauf
   │  ├─ music/verify.ts        ← Prüfung in iTunes (fetch, sonst JSONP) und MusicBrainz (1/s), Abgleich
   │  ├─ profile/types.ts       ← MusicProfile v2, Feedback
   │  ├─ profile/options.ts     ← Genres, Jahrzehnte, Sprachen, Bekanntheit, Entdeckerlust
   │  ├─ profile/repository.ts  ← Profil, Feedback, Favoriten speichern + Hooks
   │  ├─ effects/effects.ts     ← 11 Wirkungen + „Überrasche mich“ (stabile IDs)
   ├─ data/
   │  ├─ store/types.ts         ← DocumentStore-Schnittstelle
   │  ├─ store/index.web.ts     ← IndexedDB (Browser)
   │  ├─ store/index.ts         ← SQLite (nur für eine spätere native App)
   │  └─ settings.tsx           ← Einstellungen (React Context)
   ├─ lib/haptics.ts, lib/pwa.ts ← absturzsichere Haptik; Home-Bildschirm-/OS-Erkennung
   ├─ lib/confirm.ts            ← Ja/Nein-Abfrage + Meldung, die auch im Browser funktioniert
   └─ theme/tokens.ts           ← alle Farben, Abstände, Schriften, Radien, Schatten, Animationen
```

---

## 4. Designsystem (SYMPIC, seit 27.12.)

**Marke:** SYMPIC = *Picture* + *Music*. Modern, minimalistisch, warm, matt – keine Neonfarben, kein Leuchten, keine auffälligen Verläufe.

Alle Werte in `src/theme/tokens.ts`. Komponenten verwenden **niemals** feste Farb-/Größenwerte.

| Bereich | Festlegung |
| --- | --- |
| Hintergrund | warmes Schwarz `#0F0E0D` → Flächen `#181614` / `#211E1B` / gedrückt `#2B2723` (Anthrazit/Graphit) |
| Akzent | Pfirsich-Sand `#EBD5C3` (helles Ende des Icon-Bands; Aktionen, Auswahl; Text darauf `#1B1815`) · Rosé `#C99A8C` sparsam (Ansatz-Label, Favorit, Details) |
| Text | gebrochenes Weiß `#F3EEE7`, Grau `#B0A89E` / `#7A736B` |
| Linien | warm, sehr zurückhaltend (`rgba(242,232,218,0.07 / 0.13)`) |
| Status | gedämpft: Salbei, Sand, Terrakotta |
| Schrift | **Instrument Serif** (große Überschriften) + **Inter** (UI); Schriftzug „SYMPIC“ in Inter SemiBold, Laufweite 5 |
| Typo-Skala | hero 46 · display 36 · title 22 · heading 17 · body 15 · callout 13 · caption 12 · overline 11 |
| Abstände | 4-pt-Raster (4 … 48), Seitenrand 20 |
| Radien | 6 · 8 · 12 · 16 · 22 (eher kantig, passend zum Icon); Pill nur für Status-Plaketten |
| Tiefe | neutrale weiche Schatten, kein farbiges Leuchten |
| Bewegung | 150/250/420 ms, Feder beim Antippen (0,97), im Browser dezentes Abblenden beim Überfahren (Hover, 0,86) |
| App-Icon | **vom Nutzer gewählt (27.12.):** ein „S“ als gefaltetes Band in Rosé/Sand-Verlauf auf Ivory. Original: `assets/images/sympic-icon-source.png`; `scripts/sympic-icon.py` erzeugt daraus alle Größen (iOS/Android/PWA/Favicon/Splash), `logo-mark.png` (In-App-Logo) und `logo-s.png` (das S freigestellt, Deko auf der Startseite) |

**Komponenten** (`src/components/ui`): `AppText`, `Button`, `IconButton` (optional `color`), `PressableScale`, `Card`, `Chip`, `TextField`, `ListRow`, `StatusPill`, `EmptyState`, `SectionHeader`, `Screen`, `ScreenHeader` (optional `homeButton`). Marke: `components/brand/Logo.tsx`.

**Bewusst NICHT umbenannt** (sonst gingen Daten oder der Link verloren): Web-Adresse `…/SCENIQ/` und GitHub-Repo, Speicher-Schlüssel `sceniq.settings.v2`, Datenbank `sceniq`, Expo-`slug`/`scheme`. Die Prompts an Claude nennen die App weiterhin „SCENIQ“ – laut Vorgabe des Nutzers wurden beim Redesign keine Prompts geändert.

---

## 5. Datenmodell

**Dokumentenspeicher** (`src/data/store`): Sammlungen `analyses`, `favorites`, `feedback`, `profile`; jedes Dokument ist ein JSON-Objekt mit einer ID.

- Web: IndexedDB-Datenbank `sceniq` (Version 1, ein Object Store pro Sammlung). Beim Start wird der Browser gebeten, die Daten dauerhaft zu behalten (`navigator.storage.persist`).
- Native (später): SQLite-Tabelle `documents(collection, id, value_json, updated_at)`.
- `analyses` ist in Benutzung: ein `AnalysisRecord` pro Analyse = `{ id, createdAt, thumbnail (kleines JPEG als data-URI, 360 px), aspect, effect, context, analysis, edited, usage { model, inputTokens, outputTokens, costUsd } }`.
- Jede Analyse kann `recommendations` enthalten: `{ createdAt, songs[], droppedCount, filteredCount, usage }`, jeder Song `{ key, title, artist, album, year, genre, artworkUrl, source: itunes|musicbrainz, approach, reason }`.
- `profile` (id `me`): MusicProfile v2 = Lieblingsgenres, ausgeschlossene Genres, Lieblingskünstler, Bekanntheit, Entdeckerlust, Jahrzehnte, Sprachen, Notizen.
- `feedback` (id = songKey): `{ title, artist, genre, kind: like|dislike|more|not_my_style, createdAt }`.
- `favorites` (id = songKey): `{ song, savedAt }`.

**Einstellungen**: `sceniq.settings.v2` → `{ claudeApiKey, claudeModel }` (localStorage, nur auf dem Gerät).


**Bildanalyse-Schema v2** (`src/features/analysis/types.ts`):
- `content`: Zusammenfassung, Art des Fotos, Ort, Tageszeit, Wetter, Situation, Personen (Anzahl + Haltung/Stil, ohne Aussehen zu bewerten), Motive
- `visual`: 3–5 Farben (Name + Hex), Farbtemperatur, Helligkeit, Sättigung, Licht, Bildaufbau, Ästhetik-Begriffe, Zeitgefühl
- `mood`: Atmosphäre, ausgelöste Gefühle, Energie 0–1, Grundstimmung (Valenz) 0–1, „Story“-Satz
- `music`: Genres, Tempo + BPM-Bereich, Klang/Instrumente, Gesang, Epochen, Kontrast-Ideen, Begründung, Hinweis zur gewünschten Wirkung
- `tags`: nur Begriffe aus `music/vocabulary.ts` (per Schema erzwungen) – darüber wird in Phase 5 mit dem Song-Katalog verglichen
- `uncertainties`: was Claude nicht sicher erkannt hat

---

## 6. Wichtige technische Entscheidungen

| # | Entscheidung | Begründung |
| --- | --- | --- |
| E1 | Expo SDK 58 | Aktuelle stabile Version (seit 29.09.2026). |
| E2 | **Web-App (PWA) statt Expo Go** – *geändert 17.11.* | Der Nutzer kann auf seinem PC nichts installieren. Die Web-App braucht weder auf dem PC noch auf dem Handy eine Installation. Gleicher Code; eine native App bleibt später möglich. |
| E3 | **GitHub Pages** als Hosting | Kostenlos, eigene HTTPS-Adresse, automatischer Build. claude.ai-Artifacts wurden geprüft und verworfen: Sie blockieren Downloads von anderen Servern (KI-Modell), Kamera und Unterseiten-Navigation und gelten für Daten als unzuverlässig. |
| E4 | **Bild-KI: Claude mit eigenem API-Key** – *geändert 27.12., ersetzt „KI im Browser“ (und davor Ollama)* | Wunsch des Nutzers: kein Herunterladen eines Modells, möglichst einfach, beste Analyse. Verglichen wurden Claude (kostenpflichtig, Prepaid) und Gemini (Gratis-Stufe, Daten dürfen dort zur Produktverbesserung genutzt werden); **der Nutzer hat Claude gewählt** und damit die ursprüngliche Regel „keine kostenpflichtigen APIs“ bewusst aufgehoben. Umsetzung: Aufruf direkt aus dem Browser (`@anthropic-ai/sdk` mit `dangerouslyAllowBrowser`, vertretbar, weil nur der eigene Key des Nutzers auf seinem eigenen Gerät benutzt wird); strukturierte Ausgabe per JSON-Schema; Modell wählbar (Opus 5.6 Standard · Sonnet 5.6 · Haiku 5.5); Aufwand `effort: medium`; bei Opus/Sonnet ist der serverseitige Ersatz bei Ablehnungen aktiv (`fallbacks: "default"`). Anthropic speichert Anfragen bis zu 30 Tage; Fotos werden nicht zum Training benutzt. |
| E14 | Foto vor dem Senden auf ≈1200 px verkleinern | Reicht für alle Details, spart Bild-Tokens (Kosten) und Upload-Zeit. |
| E15 | Claude liefert Analyse, **keine Songs** | Eine KI kann Songs erfinden; die Regel „keine erfundenen Songs“ wird so sicher eingehalten. Die Songauswahl bleibt beim eigenen Algorithmus (Phase 5). |
| E17 | **Songs: Claude schlägt vor, SCENIQ prüft** – *27.12., Entscheidung des Nutzers* | Claude schlägt 15 Songs aus allem vor, was es kennt (5 Ansätze, Begründung). Jeder Vorschlag wird in der iTunes Search API nachgeschlagen (kostenlos, kein Konto; per `fetch`, bei fehlenden CORS-Headern automatisch per JSONP), sonst in MusicBrainz (max. 1 Anfrage/s). Abgleich von Titel und Hauptkünstler nach Normalisierung. Nicht gefundene Songs werden aussortiert und gezählt; Titel/Künstler/Jahr/Cover kommen aus der Datenbank. So bleibt die Regel „keine erfundenen Songs“ erfüllt. |
| E18 | Lernen über Feedback im Prompt statt Gewichtungs-Formel | Profil, die letzten Feedbacks (Gefällt mir, Mehr davon, Nicht mein Stil, Gefällt mir nicht) und die zuletzt gezeigten Songs werden bei jeder Anfrage mitgeschickt. „Gefällt mir nicht“ und doppelte Künstler werden zusätzlich im Code herausgefiltert. Die Gewichtungstabelle aus Abschnitt 7 ist damit nur noch Leitlinie im Prompt, kein Code. |
| E20 | **Redesign zu SYMPIC** – *27.12., Vorgabe des Nutzers* | Rein visuell: Tokens, Icon, Logo, Komponenten. Funktionen, Logik, Prompts, APIs und Datenspeicher unverändert (geprüft mit denselben automatischen Abläufen wie vorher). iOS nutzt jetzt `icon.png` (das alte Expo-Icon-Paket `assets/expo.icon` wurde entfernt). |
| E19 | Musikprofil auf einer Seite in 5 Schritten | Weniger Klicks als ein mehrseitiger Assistent; alles optional; „Ohne Profil weiter“ möglich. |
| E16 | Ergebnisse korrigierbar | Nutzer kann Begriffe entfernen und Energie/Stimmung anpassen; die Analyse wird dann als „von dir korrigiert“ markiert. |
| E5 | **IndexedDB** statt SQLite im Browser – *geändert 17.11.* | SQLite läuft im Browser nur mit speziellen Server-Headern (SharedArrayBuffer), die GitHub Pages nicht setzen kann. IndexedDB ist in allen Browsern eingebaut. |
| E6 | ~~Song-Katalog im Code~~ → ersetzt durch E17 (27.12.) | Der Nutzer wollte nicht auf ~250 Songs beschränkt sein. |
| E7 | Eigene Tab-Leiste (`expo-router/js-tabs`) | Volle gestalterische Kontrolle; zentrales „+“. |
| E8 | Eigene Kopfzeilen (`ScreenHeader`) | Einheitliches Design. |
| E9 | Foto-Entwurf im Speicher (`draft.ts`), nicht in der URL | Bild-Adressen sind im Browser sehr lang (blob/data). |
| E10 | Spotify nur über Such-Links | Kein Konto, kein Premium, keine API. |
| E11 | Reanimated-Werte über `.get()`/`.set()` | Pflicht für den aktivierten React Compiler. |
| E12 | `baseUrl` aus `EXPO_BASE_URL` + `404.html`-Kopie | Die App läuft unter `/<repository>/`; Direktlinks wie `/settings` funktionieren trotz statischem Hosting. |
| E13 | App-Name **SCENIQ** – *17.11.* | Entscheidung des Nutzers; Repository heißt gleich. Interne Namen (IndexedDB `sceniq`, Einstellungen `sceniq.settings.v2`) wurden mit umbenannt, da es noch keine Nutzerdaten gab. |

---

## 7. Empfehlungslogik (seit 27.12. von Claude umgesetzt, siehe E17/E18)

Die folgende Gewichtung war der ursprüngliche Entwurf für einen eigenen Algorithmus. Sie steckt jetzt sinngemäß im Prompt (`music/recommend.ts`):

| Faktor | Gewicht | Quelle |
| --- | --- | --- |
| Bildstimmung (Atmosphäre/Mood-Tags, Energie, Valenz) | 0,30 | ImageAnalysis |
| Gewünschte Wirkung | 0,20 | Nutzerauswahl (bei „Überrasche mich“/keine Auswahl: auf Bild + Profil verteilt) |
| Persönlicher Geschmack (Genres, Künstler, Stimmungen, gelernte Affinitäten) | 0,25 | MusicProfile |
| Musikalische Eigenschaften (Energie, Tempo, Jahrzehnt) | 0,10 | Song vs. Analyse/Profil |
| Bekanntheit vs. Entdeckerlust | 0,10 | Profil |
| Neuheit (nicht kürzlich gezeigt) | 0,05 | Verlauf |

- **Harte Filter:** abgelehnte Songs, „Nicht mein Stil“-Genres.
- **Abwechslung:** max. 1 Song pro Künstler, Abzug für kürzlich gezeigte Songs, leichte Zufallsstreuung.
- **5 Ansätze:** Perfekter Match · Ästhetischer Match · Emotionaler Match · Unerwarteter Match (bewusster **Kontrast**, innerhalb des Geschmacks) · Geheimtipp (Nische mit hohem Geschmacks-Score).

---

## 8. Stand der Funktionen

### Fertig (Phase 1)

- [x] Expo + TypeScript + Expo Router, Web-Export als PWA (Manifest, App-Icons, iOS-Meta-Tags, Vollbild auf dem Home-Bildschirm)
- [x] Designsystem (Tokens + 13 UI-Komponenten + Logo + Tab-Leiste), Dark Mode, eigene Schriften
- [x] Navigation: 4 Tabs + zentrale „+“-Aktion, Stack-Bildschirme; Direktlinks funktionieren
- [x] **Start:** Logo, Begrüßung, großer Foto-Bereich, Schnellzugriffe, leerer Zustand „Letzte Analysen“
- [x] **Foto-Upload:** Galerie, Kamera (im Handy-Browser öffnet sich direkt die Kamera), große Vorschau, Foto tauschen
- [x] **Wirkung:** 11 Kategorien + „Überrasche mich“, optional
- [x] **Einstellungen:** Anleitung „Zum Home-Bildschirm“ (passend für iPhone/Android, ausgeblendet wenn schon installiert), Status des lokalen Speichers, Bild-KI als „Phase 4“ gekennzeichnet
- [x] Lokaler Dokumentenspeicher (IndexedDB) mit Persistenz-Anfrage
- [x] Automatische Veröffentlichung auf GitHub Pages (Workflow fertig, wartet auf Repository)

### Fertig (27.12. – Phase 4 Bildanalyse, vorgezogen)

- [x] **Einstellungen:** API-Key eintragen (Schritt-für-Schritt-Anleitung, Link zu platform.claude.com), wird beim Speichern kostenlos geprüft; maskierte Anzeige, erneut prüfen, entfernen; Modellwahl mit Kostenhinweis
- [x] **Wirkung:** optionales Feld „Anlass“; „Analyse starten“ funktioniert (ohne Key: Knopf „API-Key einrichten“)
- [x] **Analyse:** Foto verkleinern → Claude → Prüfung/Normalisierung der Antwort → speichern; Ladeanimation; verständliche Fehler (Key ungültig, kein Guthaben, keine Verbindung, überlastet, abgelehnt) mit „Erneut versuchen“
- [x] **Ergebnis-Bildschirm:** Zusammenfassung, Story-Satz, Energie/Stimmung, Atmosphäre, Gefühle, Ort/Zeit/Wetter/Personen/Motive, Farbpalette, Licht, Bildaufbau, Ästhetik, Genres, Tempo/BPM, Klang, Gesang, Epoche, Begründung, Wirkung, Kontraste, Schlagwörter, Unsicherheiten, Modell + geschätzte Kosten; **korrigieren** und **löschen**
- [x] **Verlauf** und „Letzte Analysen“ auf der Startseite zeigen gespeicherte Analysen; „Alle Analysen löschen“ in den Einstellungen funktioniert
- [x] Texte angepasst: Die App sagt jetzt ehrlich, dass eine verkleinerte Kopie des Fotos zur Analyse an Anthropic geht

### Schneller, Navigation, Kostenprotokoll (27.12., Wünsche nach dem 2. Test)

- [x] **Schnellere Songsuche:** Claudes Antwort wird gestreamt. Jeder Vorschlag wird nachgeschlagen, sobald er da ist – während Claude noch schreibt. Claude schlägt gleich 20 statt 15 vor, damit Nachfragen selten nötig sind (max. 1 Nachfrage). Es werden nur so viele Songs geprüft, wie noch gebraucht werden (+2), damit iTunes’ Limit reicht.
- [x] **Deezer als zweite Datenbank** (kostenlos, ohne Konto, ca. 50 Suchen / 5 s, im Browser per JSONP). Ein Song gilt als „nicht gefunden“, wenn iTunes und Deezer ihn nicht kennen – das geht schnell. MusicBrainz (1 Suche/s) nur noch, wenn Deezer nicht erreichbar ist. Das war der Hauptgrund für lange Wartezeiten bei vielen nicht gefundenen Songs.
- [x] **Navigation:** Nach der Analyse werden Upload- und Wirkungs-Bildschirm geschlossen (`router.dismissAll()` + `push`), „Zurück“ führt direkt zum Start. Zusätzlich ein Haus-Knopf „Zum Start“ auf Analyse- und Song-Bildschirm.
- [x] **Verbrauch & Kostenprotokoll** (Einstellungen → Verbrauch): Summe aller Claude-Anfragen von SCENIQ, optional mit eingegebenem Guthaben (→ „noch ca. X $ übrig“), Protokoll pro Foto (Bildanalyse, Songsuche mit Anzahl Anfragen, Modell, Datum), Zähler zurücksetzen, Link zu platform.claude.com. Neue Sammlung `usage` (IndexedDB-Version 2), jede abgerechnete Antwort wird geloggt, auch ein verworfener Wiederholungsversuch; ältere Analysen einmalig nachgetragen. Bleibt beim Löschen von Analysen erhalten.
- Geprüft (simuliert, inkl. gestreamter Claude-Antwort): 10 Songs in einer Anfrage; mit 18 erfundenen Vorschlägen → 1 Nachfrage → 10 Songs; Zurück/Zum Start landen auf dem Start; Verbrauch zeigt Summe, Rest und Protokoll; keine Laufzeitfehler.
- Song direkt abspielen: entschieden, die Spotify-Suche bleibt (siehe O16).

### Korrekturen nach dem ersten echten Song-Test (27.12.)

Rückmeldung des Nutzers: Analyse gut. Aber (1) „In Spotify öffnen“ öffnete in der Home-Bildschirm-App ein weißes Browserfenster, das beim Zurückkommen weggeklickt werden musste; (2) einmal wurden 13 von 15 Vorschlägen nicht gefunden → nur 2 Songs; (3) „Geheimtipps“ soll im Profil „Niche“ heißen.

- [x] **Spotify:** Auf Handys öffnet SCENIQ jetzt direkt die Spotify-App (`spotify:search:…`), ohne Browserfenster; die App bleibt auf der Song-Liste. Öffnet sich Spotify nicht innerhalb von 2,5 s (nicht installiert), wird die Spotify-Website geöffnet. Am Computer weiterhin die Website im neuen Tab.
- [x] **Auffüllen:** Sind nach der Prüfung weniger als 10 Songs bestätigt, fragt SCENIQ Claude nach den nächstbesten (bis zu 2 weitere Anfragen) und gibt dabei mit, was nicht gefunden wurde. Kosten pro Zusatzanfrage etwa wie die erste Songsuche.
- [x] **Prüfung robuster:** Unterscheidet „nicht gefunden“ von „konnte nicht geprüft werden“ (offline, Sperre). iTunes wird höchstens 18× pro Minute gefragt, danach MusicBrainz. Nicht geprüfte Songs werden einmal wiederholt. Abgleich toleranter bei Apostrophen und ß.
- [x] **„Aussortierte anzeigen“** unter der Liste: zeigt, welche Vorschläge nicht gefunden wurden – damit wir sehen, ob Claude Songs erfindet oder die Prüfung zu streng ist.
- [x] Profil: „Geheimtipps“ → **„Niche“** (der Ansatz „Geheimtipp“ auf den Song-Karten bleibt).
- Geprüft: `tsc`, `lint`, Web-Build; simulierter Ablauf mit 13 erfundenen Vorschlägen in Runde 1 → zweite Anfrage enthält die Nicht-gefunden-Liste → 10 Songs; Spotify-Fallback öffnet die Website; Seite bleibt auf der Song-Liste.

### Fertig (27.12. – Phase 3 Musikprofil + Phase 5 Song-Empfehlungen)

- [x] **Musikprofil:** 5 Schritte (Lieblingsgenres, ausgeschlossene Genres, Lieblingskünstler, Bekanntheit + Entdeckerlust, Jahrzehnte + Sprache + Notizen); erscheint beim ersten „Songs finden“; „Ohne Profil weiter“ möglich; jederzeit änderbar über Profil
- [x] **Songs finden:** Claude schlägt 15 Songs vor → Prüfung in iTunes/MusicBrainz mit Fortschrittsanzeige → bis zu 10 bestätigte Songs, gespeichert mit der Analyse; „Neue Vorschläge“ (berücksichtigt Feedback und zuletzt gezeigte Songs)
- [x] **Song-Karte:** Cover, Ansatz, Titel, Künstler, Jahr, Genre, Begründung, „In Spotify öffnen“ (Such-Link), Feedback (Gefällt mir · Mehr davon · Gefällt mir nicht · Nicht mein Stil, erneut tippen = zurücknehmen), Herz
- [x] **Favoriten-Tab**, Zähler auf Start- und Profilseite; „Musikprofil zurücksetzen“ funktioniert (löscht Profil + Feedback, Favoriten bleiben)

### Geprüft (27.12., Phase 3 + 5)

- `tsc` ✅ · `expo lint` ✅ · Web-Build ✅
- Kompletter Ablauf mit **simulierten** Antworten von Claude, iTunes und MusicBrainz (Playwright, Handyformat): Profil anlegen → Songs → 10 bestätigte Songs; ein erfundener Song wurde aussortiert und gezählt; doppelter Künstler herausgefiltert; ein nur in MusicBrainz vorhandener Song erkannt; „- 2004 Remaster“ aus Titeln entfernt; Feedback und zuletzt gezeigte Songs stehen in der nächsten Anfrage; „Gefällt mir nicht“-Song kommt nicht wieder; Favorit erscheint im Tab. iTunes einmal per `fetch` und einmal mit erzwungenem Fehler → JSONP-Ersatz greift. Keine Laufzeitfehler.
- **Nicht geprüft:** echte Antworten von iTunes und MusicBrainz und echte Song-Vorschläge von Claude – der Container erreicht diese Server nicht. Erster echter Test durch den Nutzer.

### Geprüft (27.12.)

- `tsc` ✅ · `expo lint` ✅ · Web-Build ✅
- Kompletter Ablauf im Browser im Handyformat mit **simulierter** Claude-Antwort (Playwright): Key speichern + prüfen → Foto → Wirkung + Anlass → Analyse → Ergebnis → korrigieren → Verlauf; Daten überstehen ein Neuladen; Fehlerfall „Key ungültig“. Die gesendete Anfrage wurde kontrolliert (Modell, Schema, Bild als JPEG, Wirkung/Anlass, Browser-Header, Fallback). Die Normalisierung fängt falsche Werte ab (Energie > 1, vertauschte BPM, unbekannte Schlagwörter, ungültige Farben). Keine Laufzeitfehler.
- **Echter Test durch den Nutzer (27.12., Sonnet 5.6):** funktioniert, Analyse stimmt, ca. 1,5–2 Cent pro Foto. Ein Fall von Überinterpretation („Rave“) → Prompt angepasst.

### Bildunterschriften (27.12., Wunsch des Nutzers)

- Auf der Song-Seite oben: **„Noch eine Bildunterschrift?“** → Seite `captions/[id]`.
- Auswahl: zu welchem Song (aus den Empfehlungen, Vorauswahl: Favorit oder Platz 1, oder „Ohne Song“), optionale Stichworte („z. B. Berlin, Sommer 26“), Sprache (Egal/Deutsch/Englisch).
- **Ein** Claude-Aufruf (mit dem kleinen Vorschaubild, damit Claude freie Stellen erkennt) → genau 5 Vorschläge, je ein Ansatz: *Minimal, Poetisch, Persönlich, Locker & witzig, Mit Musikbezug*.
- Jeder Vorschlag: Text, Textfarbe (Name + Hex), Schriftstil, Größe, Position im 9:16-Bild, ein Satz Begründung, Knopf **„Text kopieren“** (`expo-clipboard`) und eine **ungefähre Vorschau** (Foto im Story-Format mit dem Text an der vorgeschlagenen Stelle).
- Regeln im Prompt: keine Liedzeilen zitieren (Urheberrecht, nicht prüfbar), keine erfundenen Orte/Namen/Daten (nur aus Stichworten, Anlass oder eindeutig im Bild), keine Hashtags, sparsam mit Emojis.
- Startet nur auf Knopfdruck (keine Kosten nebenbei); das Ergebnis wird an der Analyse gespeichert (`AnalysisRecord.captions`), das Kostenprotokoll zeigt „Bildunterschrift“.
- Code: `src/features/captions/` (types, generate), `src/components/captions/` (CaptionCard, StoryPreview).
- Getestet mit simulierter Claude-Antwort (Ablauf, Anfrage enthält Bild/Song/Stichworte, 5 Karten, Kopieren, Kostenprotokoll) – mit echtem Claude noch nicht.

### Weitere Funktionen (27.12., Wünsche des Nutzers)

- **Kürzere Bildunterschriften:** 1–6 Wörter, locker, kein Kitsch (Negativbeispiel steht im Prompt). Ansatz „Poetisch“ heißt jetzt „Tiefgründig“.
- **Profil, Schritt 6 „Über dich & deine Texte“:** Alter, Stil der Bildunterschriften (Kurz & clean, Cool & lässig, Witzig, Trocken/ironisch, Ästhetisch, Gefühlvoll), Emojis. Optional; geht nur in die Bildunterschriften (nicht in die Songsuche).
- **Songstelle:** Zu jedem Song schlägt Claude die Stelle für die Story vor (Intro, Strophe, Vor dem Refrain, Refrain, Bridge, Drop, Outro) mit kurzem Hinweis – ohne Liedtext, ohne Sekunden (nicht prüfbar). Ältere Empfehlungen haben das nicht.
- **Story als Bild:** „Als Story-Bild“ auf jeder Bildunterschrift → 1080×1920-JPEG (Foto füllend, Text in vorgeschlagener Farbe/Schrift/Größe/Position) → „Speichern oder teilen“ (iPhone: Bild sichern) bzw. Herunterladen. Dafür speichert jede neue Analyse eine schärfere Kopie (max. 1920 px) in der neuen Sammlung `photos` (IndexedDB-Version 3); ältere Analysen fragen einmal nach dem Foto. Nur Web (Canvas).
- **Story-Reihe:** In der Galerie bis zu 5 Fotos auf einmal wählen → jedes wird einzeln analysiert (N Analysen = N× Kosten), danach Übersicht `series/[id]`. Bei der Songsuche bekommt Claude die anderen Fotos der Reihe und deren Songs mit (roter Faden, keine Wiederholungen). Bricht ein Foto ab, bleiben die fertigen erhalten („Mit X fertigen Fotos weiter“ / „Erneut versuchen“ ohne Doppelkosten).
- **Sicherung:** Einstellungen → Sicherung: alles als eine JSON-Datei (Analysen mit Fotos, Favoriten, Feedback, Profil, Kostenprotokoll – **ohne API-Key**), auf dem iPhone über „In Dateien sichern“. Einlesen ergänzt die Daten (gleiche Einträge ersetzt, nichts gelöscht) und lädt die App neu.
- **iPhone-Safari:** Die Seite selbst ist jetzt fest (nur der Inhalt scrollt), damit sie beim Scrollen nicht verrutscht und Knöpfe beim ersten Tippen reagieren.

### Geprüft (17.11.)

- `tsc` ✅ · `expo lint` ✅ · Export für Web, Android und iOS ✅
- Web-Build unter einer Unterseite (`/storytune/`, damaliger Name) mit GitHub-Pages-Verhalten (unbekannte Pfade → `404.html`) im Handyformat getestet: Tabs, Direktlink `/settings`, Manifest, Icons – keine fehlgeschlagenen Dateien, keine Laufzeitfehler.
- IndexedDB: Testeintrag übersteht ein Neuladen der Seite.
- Upload-Ablauf (Galerie → Vorschau → Wirkung) am 16.11. durchgeklickt.

### Bewusst noch nicht gebaut (in der App gekennzeichnet)

- Nichts mehr – alle sichtbaren Knöpfe funktionieren. (Kein Abspielen von Musik, bewusst: nur Spotify-Such-Links.)

---

## 9. Bekannte Einschränkungen / offene Punkte

| # | Punkt | Auswirkung | Lösung / wann |
| --- | --- | --- | --- |
| O1 | ~~Erste Veröffentlichung bestätigen~~ | Gelöst: läuft seit 17.11., jeder Push wird automatisch veröffentlicht. | – |
| O2 | Nur vom Nutzer auf seinem Handy getestet (Modell unbekannt), Home-Bildschirm-Modus funktioniert. | Andere Geräte/Browser ungeprüft. | Phase 6. |
| O3 | **iPhone/Safari löscht Website-Daten nach 7 Tagen ohne Nutzung**, wenn die App nicht auf dem Home-Bildschirm liegt. | Verlauf/Profil könnten verloren gehen. | Hinweis in den Einstellungen; Export/Import von Profil und Favoriten in Phase 6. |
| O4 | ~~Fotos nur als temporäre `blob:`-Adressen~~ | Gelöst 27.12.: Ein kleines Vorschaubild (360 px) wird mit der Analyse gespeichert. | – |
| O5 | ~~Echter Claude-Aufruf ungetestet~~ | Gelöst 27.12.: Nutzer hat mit eigenem Key getestet (Sonnet 5.6): Key-Prüfung ok, Analyse stimmt, Kosten ca. 1,5–2 Cent pro Foto (passt zur Schätzung). Einmal zu viel hineininterpretiert („Rave“, war keiner) → Prompt-Regel gegen Überinterpretation ergänzt; Anlass-Feld hat Vorrang. | Beobachten. |
| O8 | Der API-Key liegt im localStorage des Browsers. Wer das entsperrte Handy hat, könnte ihn auslesen. | Schaden begrenzt auf das Prepaid-Guthaben. | Nur kleines Guthaben aufladen; Key bei Verlust auf platform.claude.com sperren. |
| O10 | **Echte Musikdatenbanken ungetestet.** Unklar, ob iTunes im Handy-Browser per `fetch` oder erst per JSONP antwortet. | Wenn beide nicht gehen, kommt die Meldung „Musikdatenbanken nicht erreichbar“. | Nutzer testet; ggf. andere Datenbank (z. B. Deezer). |
| O11 | iTunes erlaubt nur ca. 20 Anfragen pro Minute; eine Suche braucht bis zu 15. Zweimal schnell hintereinander „Neue Vorschläge“ kann deshalb langsamer werden (Ausweichen auf MusicBrainz mit 1/s). | Wartezeit, kein Fehler. | Beobachten; ggf. Ergebnisse zwischenspeichern. |
| O12 | Claude kennt Songs nur bis zu seinem Wissensstand; ganz neue Releases fehlen. Sehr unbekannte Geheimtipps werden öfter nicht gefunden und aussortiert. | Weniger Treffer bei „Geheimtipps“. | Anzahl aussortierter Songs steht unter der Liste. |
| O14 | Der direkte Spotify-App-Link (`spotify:search:`) ist auf echten Handys ungetestet. Ältere Berichte im Spotify-Forum sagen, dass Such-Links nicht immer funktionieren. | Falls Spotify zwar aufgeht, aber nicht sucht: nächster Schritt wäre, den genauen Song-Link über einen Dienst wie song.link zu holen. | Nutzer testet. |
| O15 | Ursache für „13 von 15 nicht gefunden“ beim ersten Test unklar (erfundene Songs, Niche-Profil, Sperre von iTunes oder zu strenger Abgleich). | – | Mit „Aussortierte anzeigen“ beim nächsten Test prüfen. |
| O16 | ~~Song in Spotify direkt abspielen~~ | Entschieden 27.12.: **Suche bleibt** (spotify:search: öffnet die Spotify-App mit der Suche). Variante A (song.link) unmöglich – dessen kostenlose API wurde am 31.07.2026 abgeschaltet. Variante B (Spotify-Login, Premium, eigene Entwickler-App) vom Nutzer nicht gewünscht. | – |
| O17 | Deezer (JSONP) und Streaming der Claude-Antwort im echten Browser ungetestet. | Fällt Deezer aus, übernimmt MusicBrainz (langsamer). | Nutzer testet. |
| O18 | Bildunterschriften mit echtem Claude ungetestet (Qualität der Texte, Farbwahl, Position). | Prompt evtl. nachschärfen. | Nutzer testet. |
| O20 | Story-Reihe, Story-Bild (Teilen-Menü), Sicherung und das feste Seitenlayout nur in Chromium simuliert, nicht auf dem iPhone. | Teilen-Menü/„Bild sichern“ kann sich je nach iOS-Version anders verhalten; Herunterladen ist der Rückfall. | Nutzer testet. |
| O19 | Die Vorschau nutzt App-Schriften, nicht die von Instagram; Instagram-Schriftnamen werden bewusst nicht genannt (nicht sicher prüfbar). | Vorschau ist „ungefähr“ beschriftet. | – |
| O13 | Der Abgleich ist absichtlich streng (Titel + Hauptkünstler). Bei ungewöhnlichen Schreibweisen kann ein echter Song aussortiert werden. | Gelegentlich 8–9 statt 10 Songs. | Beobachten. |
| O9 | Die Anleitung in den Einstellungen nennt Menüpunkte von platform.claude.com („Billing“, „API Keys“) aus dem Gedächtnis. | Bezeichnungen können leicht abweichen. | Nutzer meldet, falls etwas anders heißt. |
| O6 | Native App-Icons/Splash (für eine spätere Store-App) sind noch Expo-Standard. | Betrifft nur native Builds. | Phase 6. |
| O7 | `npm install` meldet 3 „moderate“ Hinweise in Entwicklungs-Abhängigkeiten. | Betrifft nicht die App. | Nicht mit `--force` beheben. |

---

## 10. Nächste Schritte

### Jetzt (Nutzer)

1. App neu öffnen (neue Version), ein Foto analysieren, auf **„Songs finden“** tippen und das Musikprofil ausfüllen.
2. Zurückmelden: Kommen Songs? Wie viele wurden aussortiert (steht unter der Liste)? Passen sie? Öffnet „In Spotify öffnen“ die richtige Suche? Erscheinen Cover? Was steht bei den Kosten?
3. Ein paar Feedback-Knöpfe drücken und „Neue Vorschläge“ ausprobieren.

4. **Neu:** Auf der Song-Seite „Noch eine Bildunterschrift?“ öffnen, Song wählen, Stichworte eintragen, „5 Vorschläge erstellen“ – passen Texte, Farben, Positionen?
5. **Neu:** Im Profil Schritt 6 (Alter, Stil) ausfüllen; „Als Story-Bild“ speichern; mehrere Fotos auf einmal wählen; in den Einstellungen eine Sicherung erstellen.

### Danach (wartet auf Freigabe)

- Fehler aus dem echten Test beheben.
- **Phase 6 – Qualität:** echte Geräte (iPhone/Android), Barrierefreiheit, Ladezeiten, Datensicherung (Export/Import von Profil und Favoriten wegen O3), App-Icons/Splash für eine spätere Store-App.

---

## 11. Arbeitsweise über mehrere Sessions

- Claudes Arbeitsumgebung ist ein Cloud-Container, der nach der Session gelöscht wird. Der Code liegt deshalb im GitHub-Repository `eliasab029/SCENIQ`; jede Änderung wird dorthin gepusht und automatisch veröffentlicht.
- Das Projekt ist ein Git-Repository (Branch `main`); jede Phase endet mit einem Commit.
- Zu Beginn jeder Session: dieses Dokument lesen, `npm install`, `npm run check`.
