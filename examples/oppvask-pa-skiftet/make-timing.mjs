// Derives script.json + timing.json from the al-oppvask word timings (source window 92.0-156.0 s -> 0-64 s).
import fs from 'node:fs';
// usage: node make-timing.mjs <path to the original vo.words.json>   (only needed to regenerate the example; the committed timing.json is ready to use)
const SRC = process.argv[2] || process.env.VO_WORDS, OFF = 92.0, DUR = 64;
if (!SRC) { console.error('usage: node make-timing.mjs <vo.words.json>'); process.exit(1); }
const S = [
  ['s1', 'sc1', 'Start med å sjekke rømningsveiene.'], ['s2', 'sc1', 'Hent hansker og forklær,'], ['s3', 'sc1', 'og gi alle en tydelig oppgave.'],
  ['s4', 'sc2', 'Under vasken holdes ren og skitten sone alltid adskilt.'], ['s5', 'sc2', 'Bestikk og det som kommer i kontakt med munnen, vaskes først.'], ['s6', 'sc2', 'Alt tørkes og settes tilbake på fast plass.'],
  ['s7', 'sc3', 'En time før skiftet er ferdig, tømmer dere maskinen og tar en mellomvask.'], ['s8', 'sc3', 'Start den igjen med nytt vann, så neste lag får en ren maskin.'], ['s9', 'sc3', 'Har du dagens siste skift, tar dere en grundig nedvask av maskinen og rydder hele området.'],
  ['s10', 'sc4', 'Til slutt sender du den utfylte sjekklisten i gruppa, og melder eventuelle avvik.'], ['s11', 'sc4', 'Et bilde av området viser neste arbeidsleder hvordan det står til, og hvor mye oppvask som gjenstår.'],
  ['s12', 'sc5', 'Sikkerheten går foran.'], ['s13', 'sc5', 'Ved uhell gir du førstehjelp og ringer Vaktsentralen – også når du ringer 113.'], ['s14', 'sc5', 'Uønskede hendelser meldes til BCC Event sikkerhet.'],
  ['s15', 'sc6', 'Går brannalarmen, hjelper du laget ut og venter på beskjed fra vakt.'], ['s16', 'sc6', 'Stopper maskinen, ser du på feilkodene og ringer fagansvarlig.'],
];
const words = JSON.parse(fs.readFileSync(SRC, 'utf8')).filter(w => w.s >= OFF - 0.1 && w.e <= OFF + DUR + 1);
let k = 0; const sentences = [];
for (const [id, scene, text] of S) {
  const n = text.split(/\s+/).length, ws = words.slice(k, k + n); k += n;
  sentences.push({ id, start: +(ws[0].s - OFF).toFixed(3), end: +(ws[n - 1].e - OFF).toFixed(3), words: ws.map(w => ({ w: w.w, start: +(w.s - OFF).toFixed(3), end: +(w.e - OFF).toFixed(3) })) });
}
if (k !== words.length) console.warn('word count mismatch', k, words.length);
fs.writeFileSync('script.json', JSON.stringify({ lang: 'nb', sentences: S.map(([id, scene, text]) => ({ id, text, scene })) }, null, 1));
fs.writeFileSync('timing.json', JSON.stringify({ duration: DUR, sentences }));
console.log('ok', sentences.length, 'sentences');
