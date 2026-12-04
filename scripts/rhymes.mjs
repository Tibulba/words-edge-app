// Builds public/words/rhymes.txt, the rhyme book behind Fool's mode ("Rhymes
// with"), from the CMU Pronouncing Dictionary (devDependency
// cmu-pronouncing-dictionary; the notice it must travel with is written beside
// the book as rhymes.LICENSE.txt). Run from the app root:  node scripts/rhymes.mjs
//
// A word's RHYME TAIL is its sounds from the last stressed vowel to the end,
// stress marks dropped: light -> "AY T", butter -> "AH T ER". Two words rhyme
// when they share a tail. The book groups words by tail:
//
//   @1 <tab> day light cat ...          the words a card may show, easy first
//   @2 <tab> ...                        (three levels)
//   @3 <tab> ...
//   AY T <tab> light night white ... <tab> blight contrite ...
//                ^ familiar answers        ^ the rest that are accepted
//   ! <tab> orange month ...            real words that rhyme with nothing here
//
// Which words get in: a word the lexicon knows (public/words/english.txt), or a
// plain inflection of one, or a word from the game's own everyday lists. That
// keeps the surnames and place names of the CMU list out.
import fs from 'node:fs';
import { dictionary } from 'cmu-pronouncing-dictionary';

const root = process.cwd();
const { blocked } = await import(root + '/src/game/blocklist.js');
const { commonWordsMap } = await import(root + '/src/game/words.js');
const { moreCommon } = await import(root + '/src/game/more.js');
const { popCommon } = await import(root + '/src/game/more3.js');
const { moreCore } = await import(root + '/src/game/core.js');

const lexicon = new Set(fs.readFileSync(root + '/public/words/english.txt', 'utf8').split('\n'));
// plain dictionary words only (no brands, no names): what a card may show and what a hint may spell
const plain = new Set(fs.readFileSync('/usr/share/dict/words', 'utf8').split('\n').filter((w) => /^[a-z]{3,9}$/.test(w)));

// The everyday words: the game's dealable lists, single words only.
const familiar = new Set();
// (not the lists of names: a brand, a club or a composer is no word to rhyme from)
const NAMES = new Set(['Countries', 'Cities', 'Capitals', 'Languages', 'Currencies', 'Brands', 'Apps', 'Social', 'CarBrands', 'SportsBrands', 'Shops', 'Airlines', 'Football', 'Music', 'Movies', 'TV', 'Disney', 'Superheroes', 'Cartoons', 'VideoGames', 'BoardGames', 'Books', 'Scientists', 'Painters', 'Composers', 'Gods', 'Beers', 'Cereals', 'Candy', 'FastFood', 'Coffee', 'Cocktails', 'Programming', 'Elements', 'Dinosaurs', 'Zodiac', 'MartialArts', 'Holidays']);
for (const lists of [commonWordsMap, moreCommon, popCommon, moreCore]) {
    for (const k in lists) if (!NAMES.has(k)) for (const w of lists[k]) { const x = String(w).toLowerCase().trim(); if (/^[a-z]{3,9}$/.test(x)) familiar.add(x); }
}
// The words every rhyme starts from: short, common, with plenty of company.
const CLASSIC = `day way say play stay may pay grey gray lay ray tray clay pray sway weigh they
night light right sight bright fight flight might tight white bite kite quite write height
cat hat bat mat rat sat fat flat chat that pat
dog fog log frog jog bog
sun fun run bun one done none son ton won
moon soon spoon noon tune june dune
star car far bar jar tar scar guitar
tree free three bee sea see tea key knee me we he she be flea plea ski
blue true new shoe two too who you zoo glue clue crew dew few flew grew knew stew through view
sky fly high why cry dry try buy bye die eye lie pie shy tie spy
snow slow show blow flow glow grow know low row throw toe go no so though bow
rain train brain chain main pain plain gain lane cane crane plane stain grain
king ring sing thing wing bring spring string swing sting
queen green bean clean mean seen screen teen scene machine
gold bold cold fold hold old sold told
fire wire tire hire liar higher choir desire
heart art cart part smart start chart dart
love dove glove above shove
cake bake lake make take wake snake shake break steak brake fake
ball call fall hall tall wall small crawl
bed red head bread said dead fed led shed thread spread
bear care hair chair fair share square stare wear where air pair rare dare
book look cook hook took shook brook
boat coat goat note vote wrote throat float
door floor more four store shore score roar pour war core bore
face race place space case chase base grace
game name same came flame frame shame blame
hand land sand band stand grand brand
house mouse blouse
moon balloon cartoon raccoon lagoon typhoon
nose rose close those chose toes goes knows shows
time lime climb crime dime rhyme prime slime
town down brown crown clown gown frown drown
bell sell tell well yell shell smell spell hotel
best rest test west nest chest guest vest
big dig pig wig twig fig
bird word heard third herd nerd
boy toy joy enjoy
cup up pup
dance chance glance france
dream cream team steam stream scream beam seem
duck luck truck stuck muck
ear dear fear hear near year clear beer cheer deer here
feet meet sweet street treat seat heat beat eat wheat sheet
fish dish wish
food mood rude
foot put
fox box socks rocks clocks
girl pearl curl swirl world
hill bill fill kill mill pill still will chill grill skill spill
ice dice mice nice price rice slice spice twice
ink pink think drink sink wink blink
jam ham lamb dam ram slam swim him
kiss miss this
man can fan pan plan ran van tan than
map cap gap lap nap tap clap trap snap wrap
milk silk
mind find kind blind behind
money honey funny sunny bunny
moon stone bone phone alone tone zone cone throne own grown known
mouth south
nail mail sail tail snail trail whale scale pale sale
park dark shark bark mark spark
pen ten hen men then when again
pool cool school tool fool rule
rock sock clock lock block knock shock
room broom zoom bloom
sheep sleep deep keep cheap jeep
ship chip dip hip lip trip slip flip grip
shop top stop pop hop drop mop chop crop
song long strong wrong along
stick kick pick quick sick brick trick thick
storm warm form
table cable label able
wall tall
water daughter
week speak cheek peak leak weak
wind
wood good could should hood stood would
year
yellow hello fellow
letter better butter matter
river liver shiver
mother brother other another
summer drummer
winter
flower power tower shower hour
finger singer ringer
apple
candle handle
kitten mitten written
pocket rocket socket
monkey donkey
paper
tiger
window
dragon wagon
forest
garden
bottle
button
castle
circle
dinner winner
feather weather leather together
ladder
lemon
magic tragic
number
people
pillow willow
rabbit habit
silver
spider cider rider wider
station nation
story glory
sugar
ticket cricket
turtle purple
wizard lizard`.split(/\s+/).filter(Boolean);
for (const w of CLASSIC) { familiar.add(w); plain.add(w); }
// the game's lists carry brands, clubs and surnames; a rhyme card and its hint keep to plain words
for (const w of [...familiar]) if (!plain.has(w)) familiar.delete(w);

// ── the words that get in ────────────────────────────────────────────────────
const STEMS = [[/s$/, ''], [/es$/, ''], [/ies$/, 'y'], [/ed$/, ''], [/ed$/, 'e'], [/d$/, ''], [/ing$/, ''], [/ing$/, 'e'], [/([a-z])\1ing$/, '$1'], [/([a-z])\1ed$/, '$1'], [/er$/, ''], [/er$/, 'e'], [/est$/, ''], [/ly$/, ''], [/ier$/, 'y'], [/iest$/, 'y']];
const SHORT = new Set('of to do go so no me we he be by my it is in on up at as am an or us if ox ax hi oh ow pa ma ha ah eh um'.split(' '));
const known = (w) => SHORT.has(w) || lexicon.has(w) || familiar.has(w) || STEMS.some(([re, to]) => re.test(w) && (lexicon.has(w.replace(re, to)) || familiar.has(w.replace(re, to))));

const VOWEL = /[012]$/;
function tail(pron) {
    const p = pron.split(' ');
    let at = -1;
    for (const mark of ['1', '2', '0']) {
        for (let i = p.length - 1; i >= 0; i--) if (p[i].endsWith(mark)) { at = i; break; }
        if (at >= 0) break;
    }
    if (at < 0) return null;
    return p.slice(at).map((x) => x.replace(VOWEL, '')).join(' ');
}

const main = new Map();    // word -> the tail of its first (main) pronunciation
const tails = new Map();   // word -> Set(tail)
for (const entry in dictionary) {
    const w = entry.replace(/\(\d+\)$/, '');
    if (!/^[a-z]{2,14}$/.test(w) || !known(w)) continue;
    const t = tail(dictionary[entry]);
    if (!t) continue;
    if (entry === w) main.set(w, t);
    if (!tails.has(w)) tails.set(w, new Set());
    tails.get(w).add(t);
}

const groups = new Map();  // tail -> [words]
for (const [w, ts] of tails) for (const t of ts) { if (!groups.has(t)) groups.set(t, []); groups.get(t).push(w); }

// ── the cards: which words may be shown ──────────────────────────────────────
// A word with two sounds (read, wind, bow) is never shown: which one is meant?
// Nor a word the game does not say aloud (blocklist), nor one whose rhymes are
// only its own family (lights for light is the same word again).
const isFam = (x, t) => familiar.has(x) && !blocked(x) && (main.get(x) ?? t) === t; // (can is "kan", not the "kun" of a hurried sentence)
const famIn = (t, self) => groups.get(t).filter((x) => x !== self && isFam(x, t));
const level = { 1: [], 2: [], 3: [] };
const classic = new Set(CLASSIC);
for (const w of familiar) {
    const ts = tails.get(w);
    if (!ts || ts.size !== 1 || blocked(w) || w.length < 3 || w.length > 8) continue;
    const [t] = ts;
    const all = groups.get(t).length - 1, fam = famIn(t, w).length, syl = dictionary[w].split(' ').filter((x) => VOWEL.test(x)).length;
    if (classic.has(w) && fam >= 4 && all >= 8) level[1].push(w);
    else if (fam >= 3 && all >= 6 && syl <= 2) level[2].push(w);
    else if (fam >= 2 && all >= 3) level[3].push(w);
}

// ── write the book ──────────────────────────────────────────────────────────
const lines = [];
for (const n of [1, 2, 3]) lines.push(`@${n}\t${level[n].sort().join(' ')}`);
const alone = [];
for (const [t, ws] of [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (ws.length === 1) { alone.push(ws[0]); continue; }
    const fam = ws.filter((w) => isFam(w, t)).sort();
    const rest = ws.filter((w) => !isFam(w, t)).sort();
    lines.push(`${t}\t${fam.join(' ')}\t${rest.join(' ')}`);
}
lines.push(`!\t${[...new Set(alone)].sort().join(' ')}`);
fs.writeFileSync(root + '/public/words/rhymes.txt', lines.join('\n') + '\n');
fs.writeFileSync(root + '/public/words/rhymes.LICENSE.txt', `rhymes.txt is derived from the CMU Pronouncing Dictionary (http://www.speech.cs.cmu.edu/cgi-bin/cmudict).

Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
   The contents of this file are deemed to be source code.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in
   the documentation and/or other materials provided with the
   distribution.

This work was supported in part by funding from the Defense Advanced
Research Projects Agency, the Office of Naval Research and the National
Science Foundation of the United States of America, and by member
companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
the contributions of many volunteers to the expansion and improvement of
this dictionary.

THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY \`\`AS IS'' AND
ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`);
const size = fs.statSync(root + '/public/words/rhymes.txt').size;
console.log(`words ${tails.size} | tails ${groups.size} (${alone.length} alone) | cards: ${level[1].length} easy, ${level[2].length} middle, ${level[3].length} hard | ${size} bytes`);
const show = (w) => { const [t] = tails.get(w) || []; return `${w} [${t}]: ${t ? famIn(t, w).slice(0, 8).join(' ') : '-'} (+${t ? groups.get(t).length : 0})`; };
for (const w of ['light', 'cat', 'butter', 'orange', 'money', 'station', 'more', 'saw']) console.log(' ', show(w));
const some = (a) => a.filter((_, i) => i % Math.ceil(a.length / 40) === 0).join(' ');
console.log('middle:', some(level[2])); console.log('hard:', some(level[3]));
