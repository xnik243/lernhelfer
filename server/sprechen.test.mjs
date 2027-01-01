// Podcast: jedes Sprachmodell bekommt seine eigenen Anweisungen, ohne Server und ohne KI. node server/sprechen.test.mjs
import assert from 'node:assert/strict';
import { fuerErsatz, sprechen, STIMMEN } from './sprechen.mjs';

const turns = [{ sprecher: 'b', text: '[curious] Leg mal eine Gurke in Salz. [short pause] Was passiert?', regie: 'curious, relaxed' }, { sprecher: 'a', text: '[quick, cutting in] Sie <emphasis>weint</emphasis>. [half laughing] Oder?', regie: 'quick' },
  { sprecher: 'a', text: '[sighing] …', regie: '' }, { sprecher: 'a', text: '801.', regie: 'sure' }, { sprecher: 'b', text: '[break] Fast.', regie: 'x'.repeat(200) }];

// Die Ersatzstimme kennt nur feste Laute. Alles andere läse es vor
assert.equal(fuerErsatz(turns[0].text), 'Leg mal eine Gurke in Salz. … Was passiert?');
assert.equal(fuerErsatz('[amused, trying not to laugh out loud] Na [chuckling] ja [sighing] <|speaker:1|>gut <slow>so</slow>'), 'Na [giggles] ja [sighing] gut so');

// Fish: alles in einem Stück, beide Stimmen, Anweisungen bleiben stehen. Der Ton kommt mit der halben Rate zurück
{
  const rufe = [], ton = Buffer.alloc(8); [100, 300, -5, -7].forEach((x, i) => ton.writeInt16LE(x, i * 2));
  const r = await sprechen([...turns, { sprecher: 'a', text: '<|speaker:0|>Hm.', regie: '' }], 'fish', async (body, usd) => { rufe.push(body); assert.equal(usd, 0); return { ton, rate: 44100 }; });
  assert.equal(rufe.length, 1); assert.equal(rufe[0].model, 'fish-audio/s3-pro:free'); assert.equal(rufe[0].provider.data_collection, 'deny');
  assert.deepEqual(rufe[0].input.map(t => t.voice), ['b', 'a', 'a', 'a', 'b', 'a'].map(x => STIMMEN.fish[x]));
  assert.equal(rufe[0].input[1].text, turns[1].text); assert.equal(rufe[0].input[5].text, 'Hm.', 'niemand schiebt eine fremde Stimme unter');
  assert.equal(r.rate, 22050); assert.deepEqual([r.ton.readInt16LE(0), r.ton.readInt16LE(2), r.ton.length], [200, -6, 4]);
}
// Ersatzstimme: alle Beiträge in einer Anfrage, jeder mit seiner kurzen Anweisung. Ein bloßer Seufzer wird nicht gesprochen, eine bloße Zahl schon
{
  const rufe = [];
  const r = await sprechen(turns, 'gemini', async (body, usd) => { rufe.push(body); assert.equal(usd, undefined, 'zählt nach Länge'); return { ton: Buffer.alloc(5), rate: 24000 }; });
  assert.equal(rufe.length, 1); assert.deepEqual(rufe[0].input.map(t => t.voice), ['Puck', 'Kore', 'Kore', 'Puck']); assert.equal(rufe[0].provider.data_collection, 'deny');
  assert.ok(rufe[0].input.every(t => t.instructions.length <= 100 && t.instructions.startsWith('Speak in German')));
  assert.deepEqual([r.ton.length, r.rate], [4, 24000], 'nur ganze Samples');
}
console.log('Sprechen ok');
