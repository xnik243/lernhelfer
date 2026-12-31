// Podcast der Beta: ein Teil als Gespräch zu zweit (Lena a, Max b), roher Ton zurück. Zwei Sprachmodelle, jedes mit seiner eigenen Art von Anweisung:
// Fish spricht den ganzen Teil in einem Stück und spielt mit, was in [eckigen Klammern] frei auf Englisch im Text steht.
// Qwen nimmt je Anfrage nur eine Stimme, eine kurze Anweisung für den ganzen Beitrag und im Text nur seine festen Laute.
// Stimmen nur vom Anbieter selbst: Bei Fish sind viele der übrigen echten Leuten nachgemacht
export const STIMMEN = {
  fish: { model: 'fish-audio/s3-pro:free', a: '3937b44b604249f18b94913daef94043', b: '164f91694aef42509dc9ba1b7f8e2c7e', usdProZeichen: 0 },
  qwen: { model: 'qwen/qwen-audio-3.1-tts-plus', a: 'longanhuan_v3.1', b: 'xunanchuan_v3.1', usdProZeichen: 0.00003 },
};
const LAUTE = [[/\blaugh(ing|s)?$/i, '[laughing]'], [/chuckl|giggl/i, '[giggles]'], [/\bsigh/i, '[sighing]'], [/\bgasp/i, '[gasp]'], [/pause|break/i, '…']];
export const fuerQwen = text => text.replace(/<[^>]*>/g, '').replace(/\[([^\]]*)\]/g, (_, a) => LAUTE.find(([r]) => r.test(a))?.[1] || '').replace(/\s+/g, ' ').trim();
// Sekunden vor einem Beitrag: Wer dazwischenredet, wartet nicht, wer nachdenkt, länger. Immer gleiche Lücken verraten die Maschine
const luecke = text => /^\s*(—|\[[^\]]*(cutting in|interrupt))/i.test(text) ? 0.08 : /^\s*(\[[^\]]*\]\s*)?\[[^\]]*(pause|break|think)/i.test(text) ? 0.8 : 0.35;
const ganz = ton => ton.subarray(0, ton.length & ~1);  // ganze Samples, sonst rauscht alles danach
const halb = (ton, rate) => {  // 44,1 kHz wären 39 MB je Folge, zu viel fürs Handy unterwegs
  if (rate < 40000) return { ton: ganz(ton), rate };
  const aus = Buffer.alloc((ton.length >> 2) * 2);
  for (let i = 0; i < aus.length; i += 2) aus.writeInt16LE((ton.readInt16LE(2 * i) + ton.readInt16LE(2 * i + 2)) >> 1, i);
  return { ton: aus, rate: rate / 2 };
};
// rufen(body, usd) schickt eine Anfrage und gibt { ton, rate } zurück. usd: was sie kostet, wenn sie klappt; OpenRouter nennt bei Ton keinen Preis
export async function sprechen(turns, wer, rufen) {
  const s = STIMMEN[wer], provider = { data_collection: 'deny' };
  if (wer === 'fish') {
    const { ton, rate } = await rufen({ model: s.model, response_format: 'pcm', provider, input: turns.map(t => ({ text: t.text.replace(/<\|[^>]*>/g, ''), voice: s[t.sprecher] })) }, 0);
    return halb(ton, rate);
  }
  const teile = turns.map(t => ({ ...t, sagt: fuerQwen(t.text) })).filter(t => /[\p{L}\p{N}]/u.test(t.sagt.replace(/\[[^\]]*\]/g, ''))), fertig = [];
  let dran = 0;
  const lief = await Promise.allSettled(Array.from({ length: 4 }, async () => {
    while (dran < teile.length) {
      const i = dran++, t = teile[i], body = { model: s.model, response_format: 'pcm', provider, voice: s[t.sprecher], input: t.sagt, instructions: `Speak in German like a native, ${t.regie}`.slice(0, 100) };
      const los = () => rufen(body, t.sagt.length * s.usdProZeichen);
      try { fertig[i] = await los().catch(() => new Promise(ok => setTimeout(ok, 500)).then(los)); } catch (e) { dran = teile.length; throw e; }  // bei rund 60 Anfragen je Folge stolpert leicht eine
    }
  }));
  const kaputt = lief.find(x => x.reason);  // erst jetzt: Was noch lief, kostet auch und muss vorher gebucht sein
  if (kaputt) throw kaputt.reason;
  const rate = fertig[0]?.rate || 24000;
  return { rate, ton: Buffer.concat(fertig.flatMap((x, i) => i ? [Buffer.alloc(Math.round(luecke(teile[i].text) * rate) * 2), ganz(x.ton)] : [ganz(x.ton)])) };
}
