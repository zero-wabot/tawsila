// Generates the Egyptian-Arabic voice clips for توصيلة with ElevenLabs.
// Usage: ELEVENLABS_API_KEY=... node scripts/generate-voice.mjs [voice_id]
// Default voice: "Ahmad" style multilingual voice — pass any voice id from your library.

import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.ELEVENLABS_API_KEY;
if (!API_KEY) {
  console.error('Set ELEVENLABS_API_KEY first (ElevenLabs → Profile → API keys).');
  process.exit(1);
}

const VOICE_ID = process.argv[2] || process.env.ELEVENLABS_VOICE_ID || 'onwK4e9ZLuTAKqWW03F9';
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';

const LINES = {
  start: 'يلا بينا، الشيفت بدأ. وصّل الطلبات وخلي بالك من الزحمة.',
  pickup: 'وصلت الطلب.',
  crash: 'خبطة! خد بالك من الطريق.',
  near: 'قريب أوي!',
  over: 'خلص الشيفت. شغل جامد.',
};

const outDir = path.join(process.cwd(), 'voice');
fs.mkdirSync(outDir, { recursive: true });

for (const [key, text] of Object.entries(LINES)) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': API_KEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: MODEL,
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  if (!res.ok) {
    console.error(key, res.status, (await res.text()).slice(0, 200));
    process.exit(1);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(outDir, `${key}.mp3`), buf);
  console.log(key, buf.length, 'bytes');
}
console.log('done → voice/*.mp3');
