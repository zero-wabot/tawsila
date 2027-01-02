#!/usr/bin/env python3
"""بيرندر الخمس جُمل المصرية بصوت راجل مصري (neural TTS من Edge، صوت ar-EG-ShakirNeural).

    pip install edge-tts
    python3 scripts/render-voice-edge.py

بيكتب voice/{start,pickup,crash,near,over}.mp3 — نفس الأسماء اللي voice.js بيدوّر عليها.
لو عايز ترندر بـ ElevenLabs بدل كده: ELEVENLABS_API_KEY=... node scripts/generate-voice.mjs
"""
import asyncio
import os

import edge_tts

VOICE = "ar-EG-ShakirNeural"
LINES = {
    "start": "يلا بينا، الشيفت بدأ. وصّل الطلبات وخلي بالك من الزحمة.",
    "pickup": "وصلت الطلب.",
    "crash": "خبطة! خد بالك من الطريق.",
    "near": "قريب أوي!",
    "over": "خلص الشيفت. شغل جامد.",
}


async def main() -> None:
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "voice")
    os.makedirs(out, exist_ok=True)
    for key, text in LINES.items():
        path = os.path.join(out, f"{key}.mp3")
        await edge_tts.Communicate(text, VOICE).save(path)
        print(key, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    asyncio.run(main())
