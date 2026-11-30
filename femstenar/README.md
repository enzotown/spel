# Fem stenar

Koreanskt gonggi (공기) för barn 4–7 år: svep upp en sten, plocka de andra från bordet medan
den är i luften och fånga den fallande stenen. Tre steg — en sten, två stenar, tre stenar i
taget — sedan fest.

Live: https://spel.shipholm.dev/femstenar/

## Filer

- `index.html` — canvas, manifest, Lgr22-märke
- `app.js` — hela spelet (layout, fysik, ritning, ljud)
- `kotten.js` — maskoten (från `verktyg/kotten/`)
- `sma-ljud.js` — tyst pet när ett tryck annars är stumt
- `ljud/` — röst från Shipholm (`roster.txt` → `rost.py`), `lines.js`, `rosten.js`
- `larare.html` — målgrupp, lärandemål, Lgr22, spelguide

## Så fungerar det

- Ett svep uppåt (var som helst på bordet) kastar en sten. Lufttiden är `1,9 + 0,85 × antal`
  sekunder, så det finns tid att plocka.
- Varje sten som plockas flyger ner i skålen och räknas högt ("Ett", "Två").
- När rätt antal är plockat lyser en gul ring runt den fallande stenen; tryck på den för att
  fånga. Fångas den inte studsar den på bordet och kastet görs om — inget tas bort, inga poäng dras.
- Tre nivåer ger tre stjärnor, sedan fri lek. Inget förlusttillstånd finns.

## Testkrok

`window.__fs` med `state()`, `level(n)`, `toss()`, `pick(i)`, `catchFly()`, `tick(n)`,
`fest()`, `rects()`. `tick(n)` stegar simuleringen deterministiskt (0,033 s per steg), vilket
behövs eftersom `requestAnimationFrame` stryps i en bakgrundsflik.

## AI

Texten, röstens meningar och spelets uppbyggnad skrevs med AI när spelet byggdes och ligger
färdiga i appen. Inget skickas till någon AI när barnet spelar, inget barns data lämnar enheten
och barnet kan inte få ett oväntat svar.

## Källa

Gonggi/공기: fem stenar, nivåer där man plockar en, två och tre åt gången
(Wikipedia "Gonggi"; korea.lablob.com; gonggigame.org). Fysisk lek — digitaliserad med svep
och tryck; regeln att man förlorar sin tur är utbytt mot att kastet görs om.
