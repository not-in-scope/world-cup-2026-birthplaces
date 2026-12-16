// Rebuilds the birth-country data for the 2026 World Cup squads.
//
// How to run: open https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads
// in a browser, open the developer console, paste this file and press Enter.
// When it finishes, it downloads world_cup_2026_birth_countries.csv.
//
// Steps:
// 1. Read every squad table on the page (48 teams x 26 players).
// 2. Look up each player's Wikidata item and place of birth (P19).
// 3. Map each place to its country (P17). For places in the United Kingdom or
//    the Kingdom of the Netherlands, walk up "located in" (P131) to find England,
//    Scotland, Wales, Northern Ireland, the Netherlands or Curaçao.
// 4. Count players for each birth country and team pair.

(async () => {
  const SQUAD = 26;
  const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  const wd = async (ids) => {
    const out = {};
    for (const c of chunk(ids, 50)) {
      const url = 'https://www.wikidata.org/w/api.php?action=wbgetentities&props=claims|labels&languages=en&format=json&origin=*&ids=' + c.join('|');
      Object.assign(out, (await fetch(url).then((r) => r.json())).entities);
    }
    return out;
  };
  // Pick the preferred value, else a current one (no end date), else the first.
  const pick = (claims) => {
    const ok = (claims || []).filter((c) => c.mainsnak.datavalue);
    const c = ok.find((c) => c.rank === 'preferred') || ok.find((c) => !(c.qualifiers && c.qualifiers.P582)) || ok[0];
    return c ? c.mainsnak.datavalue.value.id : null;
  };

  // 1. Squads
  const players = [];
  document.querySelectorAll('table.wikitable').forEach((tb) => {
    const rows = tb.querySelectorAll('tr.nat-fs-player');
    if (!rows.length) return;
    let el = tb, team = null;
    while (el && !team) {
      el = el.previousElementSibling || el.parentElement;
      if (el && el.matches('h3, div.mw-heading3')) team = el.textContent.replace('[edit]', '').trim();
    }
    rows.forEach((r) => {
      const a = r.querySelector('th a');
      players.push({ team, title: decodeURIComponent(a.getAttribute('href').split('/wiki/')[1]).replace(/_/g, ' ') });
    });
  });
  console.log(`Players: ${players.length}`);

  // 2. Wikidata items and birthplaces
  const qid = {};
  for (const c of chunk([...new Set(players.map((p) => p.title))], 50)) {
    const j = await fetch('/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json&titles=' + encodeURIComponent(c.join('|'))).then((r) => r.json());
    const norm = {}, red = {}, byTitle = {};
    (j.query.normalized || []).forEach((n) => (norm[n.from] = n.to));
    (j.query.redirects || []).forEach((n) => (red[n.from] = n.to));
    Object.values(j.query.pages).forEach((pg) => pg.pageprops && (byTitle[pg.title] = pg.pageprops.wikibase_item));
    c.forEach((t) => { let x = norm[t] || t; x = red[x] || x; qid[t] = byTitle[x] || null; });
  }
  const people = await wd([...new Set(Object.values(qid).filter(Boolean))]);
  const birth = {};
  for (const [t, q] of Object.entries(qid)) birth[t] = q && people[q] ? pick(people[q].claims.P19) : null;

  // 3. Birthplace to country
  const places = [...new Set(Object.values(birth).filter(Boolean))];
  const pe = await wd(places);
  const SPLIT = new Set(['Q145', 'Q29999']); // United Kingdom, Kingdom of the Netherlands
  const TARGET = new Set(['Q21', 'Q22', 'Q25', 'Q26', 'Q55', 'Q25279']); // England, Scotland, Wales, N. Ireland, Netherlands, Curaçao
  const cache = { ...pe }, ctry = {};
  let frontier = [];
  for (const pl of places) {
    const e = pe[pl];
    if (!e || !e.claims) continue;
    if (TARGET.has(pl)) { ctry[pl] = pl; continue; }
    const c = pick(e.claims.P17);
    ctry[pl] = c;
    if (c && SPLIT.has(c)) frontier.push({ pl, cur: pl, i: 0 });
  }
  while (frontier.length) {
    const next = [], keep = [];
    for (const f of frontier) {
      const e = cache[f.cur];
      const ids = (e && e.claims && e.claims.P131 ? e.claims.P131 : []).filter((x) => x.mainsnak.datavalue).map((x) => x.mainsnak.datavalue.value.id);
      const hit = ids.find((id) => TARGET.has(id));
      if (hit) { ctry[f.pl] = hit; continue; }
      if (!ids[0] || f.i > 10) continue;
      f.cur = ids[0]; f.i++; keep.push(f);
      if (!cache[ids[0]]) next.push(ids[0]);
    }
    if (next.length) Object.assign(cache, await wd([...new Set(next)]));
    frontier = keep;
  }
  const ce = await wd([...new Set(Object.values(ctry).filter(Boolean))]);
  const rename = { 'Democratic Republic of the Congo': 'DR Congo', "Côte d'Ivoire": 'Ivory Coast', 'Türkiye': 'Turkey', 'Kingdom of the Netherlands': 'Netherlands' };
  const label = (id) => { const l = id && ce[id] && ce[id].labels.en ? ce[id].labels.en.value : id; return rename[l] || l; };

  // 4. Count and download
  const counts = {};
  players.forEach((p) => { const k = label(ctry[birth[p.title]]) + '|' + p.team; counts[k] = (counts[k] || 0) + 1; });
  const rows = Object.entries(counts).map(([k, n]) => { const [b, t] = k.split('|'); return [b, t, n]; })
    .sort((a, b) => a[0].localeCompare(b[0]) || b[2] - a[2]);
  const csv = ['birth_country,national_team,players,percent_of_squad,born_in_team_country']
    .concat(rows.map(([b, t, n]) => [b, t, n, Math.round((n / SQUAD) * 1000) / 10, b === t ? 'True' : 'False'].map((v) => /[,"]/.test(v) ? `"${v}"` : v).join(',')))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
  a.download = 'world_cup_2026_birth_countries.csv';
  a.click();
  console.log(`Done: ${players.length} players, ${new Set(rows.map((r) => r[0])).size} birth countries.`);
})();
