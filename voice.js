/* توصيلة — طبقة الصوت البشري
   الملفات في voice/*.mp3 (صوت راجل مصري). لو مش موجودة، بيرجع لصوت المتصفح العربي
   (Web Speech) وبعده للـ beeps بتاعة game.js.
   لتوليد الملفات:
     - neural TTS من Edge: python3 scripts/render-voice-edge.py
     - ElevenLabs: ELEVENLABS_API_KEY=... node scripts/generate-voice.mjs [voice_id] */

const LINES = {
  start:  { file: 'voice/start.mp3',  text: 'يلا بينا، الشيفت بدأ. وصّل الطلبات وخلي بالك من الزحمة.' },
  pickup: { file: 'voice/pickup.mp3', text: 'وصلت الطلب.' },
  crash:  { file: 'voice/crash.mp3',  text: 'خبطة! خد بالك من الطريق.' },
  near:   { file: 'voice/near.mp3',   text: 'قريب أوي!' },
  over:   { file: 'voice/over.mp3',   text: 'خلص الشيفت. شغل جامد.' },
};

const cache = new Map();
let enabled = true;

function preload() {
  for (const [key, line] of Object.entries(LINES)) {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = line.file;
    audio.dataset.ready = 'pending';
    audio.addEventListener('canplaythrough', () => { audio.dataset.ready = 'ok'; }, { once: true });
    audio.addEventListener('error', () => { audio.dataset.ready = 'missing'; }, { once: true });
    cache.set(key, audio);
  }
}

function speakFallback(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-EG';
    u.rate = 1.02;
    u.pitch = 1.0;
    u.volume = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {}
}

const Voice = {
  init() { preload(); },
  setEnabled(on) { enabled = on; if (!on && 'speechSynthesis' in window) window.speechSynthesis.cancel(); },
  say(key) {
    if (!enabled) return false;
    const audio = cache.get(key);
    const line = LINES[key];
    if (!line) return false;
    if (audio && audio.dataset.ready === 'ok') {
      try {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return true;
      } catch {}
    }
    // ملفات الصوت مش موجودة: خلّي اللعبة مسموعة برضه.
    speakFallback(line.text);
    return false;
  },
  // For the entry write-up / debugging.
  manifest() { return LINES; },
};

window.Voice = Voice;
