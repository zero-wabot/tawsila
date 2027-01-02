# Ultimate AI Game Hackathon — entry draft (توصيلة)

**Title:** توصيلة — Tawsila: a Cairo delivery run
**Tagline:** A one-file arcade game: dodge Cairo traffic, collect the orders, hear the driver talk back.

**Play (free, no install):** https://zero-wabot.github.io/tawsila/
**Repo:** https://github.com/zero-wabot/tawsila
**Video:** (to be recorded after the ElevenLabs voice is generated)

## What it is
Tawsila is a mobile-first arcade game about the most Cairo job there is: a delivery scooter working a shift in traffic. You drag your finger to weave between sedans, taxis, tuk-tuks and microbuses, grab the parcels that drop into the lanes, and keep three hearts alive. Every parcel is a delivered order, and the traffic gets denser the longer you last. Best score is saved on the device.

## How it is built
- One HTML file plus `game.js`: Canvas 2D, a fixed-timestep game loop, and a procedural renderer — no images, no sprites, no libraries.
- Everything on screen (road, curbs, buildings, palms, cars, scooter, parcels) is drawn with code, so the whole game is ~24 KB of JavaScript.
- Sound is WebAudio for the beeps, plus a voice layer (`voice.js`) with five Egyptian-Arabic lines played at the shift start, on pickup, on a crash, on a near miss, and at the end of the shift.

## AI tools and what each one did
- **AI coding agent (Instinct)** — wrote the game loop, collision, procedural art, HUD and the voice layer; every part was then tested in a headless Chrome run (no page errors, score and timer verified).
- **ElevenLabs (multilingual v2)** — the five Egyptian-Arabic lines, generated with `scripts/generate-voice.mjs` and shipped as `voice/*.mp3`. If the files are missing the game falls back to the browser's Arabic speech synthesis, so the demo never breaks.

## The ElevenLabs answer (for the prize question)
The driver's voice is the character of the game: the shift starts with him talking, he reacts when a parcel lands, swears softly when he crashes, and signs off when the shift ends. ElevenLabs is used for all five lines; the generation script and the exact lines are in the repo, so the voice can be regenerated with any voice id.

## How to run
Open `index.html`, or `python3 -m http.server 8080` and visit localhost:8080. Controls: drag on mobile, arrow keys or A/D on desktop.
