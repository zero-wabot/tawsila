# voice/

الأصوات المصرية اللي `voice.js` بيشغّلها: `start.mp3`، `pickup.mp3`، `crash.mp3`، `near.mp3`، `over.mp3`.

## اللي في الريبو دلوقتي
مرندرة بصوت راجل مصري (neural TTS من Edge، الصوت `ar-EG-ShakirNeural`):

```bash
pip install edge-tts
python3 scripts/render-voice-edge.py
```

## البديل: ElevenLabs
نفس الجُمل عبر ElevenLabs (multilingual v2) بسكربت `scripts/generate-voice.mjs`:

```bash
ELEVENLABS_API_KEY=... node scripts/generate-voice.mjs <voice_id>
```

نفس أسماء الملفات، فلو الملفات اتولّدت من ElevenLabs بتاخد مكان القديمة على طول. لو المجلد فاضي، اللعبة بترجع لصوت المتصفح العربي (Web Speech) + نغمات WebAudio، فمفيش كسر.
