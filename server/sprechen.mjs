// Podcast der Beta: ein Teil als Gespräch zu zweit (Lena a, Max b), roher Ton zurück. Zwei Sprachmodelle, jedes mit seiner eigenen Art von Anweisung:
// Fish spricht den ganzen Teil in einem Stück und spielt mit, was in [eckigen Klammern] frei auf Englisch im Text steht.
// Gemini springt ein, wenn Fish nicht antwortet: eine kurze Anweisung je Beitrag, im Text nur feste Laute.
// Stimmen nur vom Anbieter selbst: Bei Fish sind viele der übrigen echten Leuten nachgemacht
export const STIMMEN = {
  fish: { model: 'fish-audio/s3-pro:free', a: '3937b44b604249f18b94913daef94043', b: '164f91694aef42509dc9ba1b7f8e2c7e', usdProZeichen: 0 },
  gemini: { model: 'google/gemini-3.8-flash-tts', a: 'Kore', b: 'Puck' },
};
const LAUTE = [[/\blaugh(ing|s)?$/i, '[laughing]'], [/chuckl|giggl/i, '[giggles]'], [/\bsigh/i, '[sighing]'], [/\bgasp/i, '[gasp]'], [/pause|break/i, '…']];
export const fuerErsatz = text => text.replace(/<[^>]*>/g, '').replace(/\[([^\]]*)\]/g, (_, a) => LAUTE.find(([r]) => r.test(a))?.[1] || '').replace(/\s+/g, ' ').trim();
const ganz = ton => ton.subarray(0, ton.length & ~1);  // ganze Samples, sonst rauscht alles danach
const halb = (ton, rate) => {  // 44,1 kHz wären 39 MB je Folge, zu viel fürs Handy unterwegs
  if (rate < 40000) return { ton: ganz(ton), rate };
  const aus = Buffer.alloc((ton.length >> 2) * 2);
  for (let i = 0; i < aus.length; i += 2) aus.writeInt16LE((ton.readInt16LE(2 * i) + ton.readInt16LE(2 * i + 2)) >> 1, i);
  return { ton: aus, rate: rate / 2 };
};
// rufen(body, usd) schickt eine Anfrage und gibt { ton, rate } zurück. usd: was sie kostet; ohne Angabe zählt die Länge des Tons, denn OpenRouter nennt dafür keinen Preis
export async function sprechen(turns, wer, rufen) {
  const s = STIMMEN[wer], provider = { data_collection: 'deny' };
  if (wer === 'fish') {
    const { ton, rate } = await rufen({ model: s.model, response_format: 'pcm', provider, input: turns.map(t => ({ text: t.text.replace(/<\|[^>]*>/g, ''), voice: s[t.sprecher] })) }, 0);
    return halb(ton, rate);
  }
  const teile = turns.map(t => ({ ...t, sagt: fuerErsatz(t.text) })).filter(t => /[\p{L}\p{N}]/u.test(t.sagt.replace(/\[[^\]]*\]/g, '')));
  const { ton, rate } = await rufen({ model: s.model, response_format: 'pcm', provider, input: teile.map(t => ({ text: t.sagt, voice: s[t.sprecher], instructions: `Speak in German like a native, ${t.regie}`.slice(0, 100) })) });
  return halb(ton, rate);
}
