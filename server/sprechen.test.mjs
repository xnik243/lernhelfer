// Podcast: jedes Sprachmodell bekommt seine eigenen Anweisungen, ohne Server und ohne KI. node server/sprechen.test.mjs
import assert from 'node:assert/strict';
import { fuerQwen, sprechen, STIMMEN } from './sprechen.mjs';

const turns = [{ sprecher: 'b', text: '[curious] Leg mal eine Gurke in Salz. [short pause] Was passiert?', regie: 'curious, relaxed' }, { sprecher: 'a', text: '[quick, cutting in] Sie <emphasis>weint</emphasis>. [half laughing] Oder?', regie: 'quick' },
  { sprecher: 'a', text: '[sighing] …', regie: '' }, { sprecher: 'a', text: '801.', regie: 'sure' }, { sprecher: 'b', text: '[pause] Fast.', regie: 'x'.repeat(200) }];

// Qwen kennt nur feste Laute. Alles andere läse es vor
assert.equal(fuerQwen(turns[0].text), 'Leg mal eine Gurke in Salz. … Was passiert?');
assert.equal(fuerQwen('[amused, trying not to laugh out loud] Na [chuckling] ja [sighing] <|speaker:1|>gut <slow>so</slow>'), 'Na [giggles] ja [sighing] gut so');

// Fish: alles in einem Stück, beide Stimmen, Anweisungen bleiben stehen. Der Ton kommt mit der halben Rate zurück
{
  const rufe = [], ton = Buffer.alloc(8); [100, 300, -5, -7].forEach((x, i) => ton.writeInt16LE(x, i * 2));
  const r = await sprechen([...turns, { sprecher: 'a', text: '<|speaker:0|>Hm.', regie: '' }], 'fish', async (body, usd) => { rufe.push(body); assert.equal(usd, 0); return { ton, rate: 44100 }; });
  assert.equal(rufe.length, 1); assert.equal(rufe[0].model, 'fish-audio/s3-pro:free'); assert.equal(rufe[0].provider.data_collection, 'deny');
  assert.deepEqual(rufe[0].input.map(t => t.voice), ['b', 'a', 'a', 'a', 'b', 'a'].map(x => STIMMEN.fish[x]));
  assert.equal(rufe[0].input[1].text, turns[1].text); assert.equal(rufe[0].input[5].text, 'Hm.', 'niemand schiebt eine fremde Stimme unter');
  assert.equal(r.rate, 22050); assert.deepEqual([r.ton.readInt16LE(0), r.ton.readInt16LE(2), r.ton.length], [200, -6, 4]);
}
// Qwen: jeder Beitrag für sich, in der richtigen Reihenfolge zusammengesetzt, mit ungleichen Pausen. Einmal stolpern ist erlaubt
{
  const rufe = []; let kosten = 0, erst = true;
  const r = await sprechen(turns, 'qwen', async (body, usd) => {
    rufe.push(body);
    if (body.input === 'Fast.' || body.input === '… Fast.') await new Promise(ok => setTimeout(ok, 5)); else if (erst) { erst = false; throw new Error('kurz weg'); }
    kosten += usd;
    return { ton: Buffer.alloc(5, rufe.length), rate: 24000 };
  });
  assert.equal(rufe.length, 5, 'vier Beiträge, einer davon zweimal; ein bloßer Seufzer wird nicht gesprochen, eine bloße Zahl schon');
  assert.ok(rufe.every(b => b.instructions.length <= 100 && b.instructions.startsWith('Speak in German')));
  assert.equal(r.ton.length, 4 * 4 + 2 * Math.round(0.08 * 24000) + 2 * Math.round(0.35 * 24000) + 2 * Math.round(0.8 * 24000));
  assert.ok(Math.abs(kosten - 0.00003 * (43 + 27 + 4 + 7)) < 1e-9, String(kosten));
}
// Fällt ein Beitrag zweimal aus, ist der Teil weg. Der Fehler kommt aber erst, wenn auch die übrigen Anfragen fertig sind, sonst bucht sie niemand
{
  let offen = 0;
  await assert.rejects(sprechen(turns, 'qwen', async body => { offen++; await new Promise(ok => setTimeout(ok, body.input.startsWith('Leg') ? 0 : 900)); offen--; if (body.input.startsWith('Leg')) throw new Error('weg'); return { ton: Buffer.alloc(2), rate: 24000 }; }), /weg/);
  assert.equal(offen, 0);
}
console.log('Sprechen ok');
