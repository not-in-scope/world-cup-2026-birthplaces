# World Cup 2026 Birthplaces

Where the 1,248 players at the 2026 FIFA World Cup were born, and how many played for a country other than the one they were born in. Compare birth countries, rank the 48 teams by share of squad born abroad, and drill into any country or team on a zoomable map.

**Live site:** https://not-in-scope.github.io/world-cup-2026-birthplaces/

- `index.html` is the whole page. All 65 birth countries and 48 teams are shown in scrollable panels. It loads d3, topojson and Chart.js from jsDelivr.
- `data/world_cup_2026_birth_countries.csv` has one row for each birth country and team pair: players, percent of the 26-player squad, and whether the birth country is the team's own country.
- `data/world_cup_2026_players.csv` lists all 1,248 players with team, birthplace, birth country and source, so every count can be traced to a named player.
- `scripts/fetch_birthplaces.js` rebuilds the counts CSV from Wikidata. Open Wikipedia's [2026 FIFA World Cup squads](https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads) page, paste the script into the browser console, and it downloads a fresh CSV.

## Method

- Squads come from Wikipedia (48 teams × 26 players).
- Each player's place of birth comes from Wikidata (property P19), mapped to its present-day country.
- Every birthplace was then checked against the player's Wikipedia article. Where they disagreed, Wikipedia was used. 13 players were corrected this way; the `source` column in `data/world_cup_2026_players.csv` names each one and what Wikidata said. The fetch script does not apply these corrections, so re-check them after a re-run.
- UK-born players are assigned to England, Scotland, Wales or Northern Ireland. Players born in the Kingdom of the Netherlands are assigned to the Netherlands or Curaçao.
- Overseas regions count with their parent country. For example, French Guiana counts as France.
- Totals match The Athletic's published counts (France 99, Netherlands 67, Germany 50, England 47, Spain 36) and the published total of 292 players born outside the country they represent.
- Counts are by birthplace, not citizenship.

Data pulled December 16, 2026.

Preview locally with `python -m http.server 8000` and open `http://localhost:8000/`.
