# Kendama — kula i kopp

Svenskt lekspel för barn 4–7 år. Kulan hänger i ett snöre från kendaman och vilar på bordet:
barnet sveper upp den, följer den med blicken och flyttar kendaman så att koppen står under
kulan när den faller ner.

- **Live:** https://spel.shipholm.dev/kendama/
- **Källa:** `spel/kendama/`
- **Spelet:** fyra steg — stor kopp, stor kopp med vind, liten kopp, spetsen — sedan fest där
  kulan får kastas hur många gånger som helst. Fyra stjärnor, ingen förlust, ingen klocka.

## Mekaniken

Kendama (けん玉) är ett japanskt skicklighetsspel: ett handtag med kopp och spets och en kula med
ett hål, bunden i ett snöre. Kulan ska fångas i koppen eller träs på spetsen. Den formen — tre
koppar och en spets — tog Egusa Hamaji fram 1918 i Kure, och Hatsukaichi i Hiroshima är
tillverkningsorten. I Japan har skolan använt kendama i ett sekel för att den tränar koncentration
och rytm och för att framsteg syns på några minuter.

På en pekskärm går det inte att röra på knäna, så spelet delar upp rörelsen i två händer:

1. **Svep kulan uppåt.** Svepets längd blir kastets fart (`v0 = 900 + f·330`), svepets riktning
   blir sidled. En prickad bäge visar hela banan medan fingret rör sig, så barnet ser sin egen
   förutsägelse innan den händer.
2. **Flytta kendaman i sidled** medan kulan är i luften — ett finger var som helst duger. En grön
   streckad linje visar var kulan tänker landa.

Fysiken är enkel och förutsägbar: `g = 1600 px/s²`, kulan stannar i koppen när den korsar
koppkanten på väg ner och är inom `0,94 · koppradien` från kendamans mitt. I sista steget är koppen
smalare än kulan, så bara spetsen kan fånga den.

## Svårighetsstegen

| Steg | Kopp | Vind | Vad som är nytt |
|------|------|------|-----------------|
| 1 | stor | 0 | svep upp — kulan faller tillbaka i koppen av sig själv |
| 2 | stor | +150 px/s | kendaman måste flyttas medan kulan är i luften |
| 3 | 62 % | −165 px/s | mindre kopp, vinden åt andra hållet |
| 4 | smalare än kulan | +110 px/s | bara spetsen kan fånga kulan |

## Filer

`index.html` (skal), `app.js` (allt), `kotten.js` (figuren), `sma-ljud.js` (tyst pet när inget
annat låter), `ljud/` (14 röster från Shipholm, `nst`), `sw.js`, `manifest.webmanifest`,
`icon-180.png`, `icon-512.png`, `delningsbild.png` (1200×630), `larare.html`.

## AI i appen

Texten, röstens meningar och spelets uppbyggnad skrevs med AI när spelet byggdes och ligger
färdiga i appen. Inget skickas till någon AI när barnet spelar, inget barns data lämnar enheten och
barnet kan därför aldrig få ett oväntat svar.

## Testat

- 1024×768 och 768×1024: alla fyra stegen spelade till fest, kulan fångad i varje steg.
- 390×844 och 844×390: allt innanför kanterna, rotation mitt i ett kast fungerar (kulan hittar
  hem, inga JS-fel).
- Riktiga `PointerEvent`: svep på kulan startar kastet, drag flyttar kendaman.
- Röst: 14 filer, `new Audio('ljud/kendama-01.mp3')` spelas efter första trycket, `__errs` tom.
- Ingen `speechSynthesis` någonstans i appen.
