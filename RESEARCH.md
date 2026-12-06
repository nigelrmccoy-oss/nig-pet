# Nig-Pet research notes

Scope: **mechanics and ideas only**. Everything in this repo (device, creatures, sprites, names, sounds, 3D model) is original. No Bandai logos, names, sprites, sounds or ROM data are used, and no dumped ROM was ever downloaded or run. Summaries below are in my own words.

## 1. Reverse-engineering writeups (what they taught us about the *design*)
- Natalie Silvanovich, "Many Tamagotchis Were Harmed in the Making of this Presentation" (29C3) — https://www.youtube.com/watch?v=c4PkcZScBV8 ; slides (30C3 follow-up) https://events.ccc.de/congress/2013/Fahrplan/system/attachments/2195/original/30c3_(1).pdf ; Hackaday summary https://hackaday.com/2012/12/31/tamagotchi-hacking-in-depth/ ; second talk https://www.youtube.com/watch?v=qbTgDfB0cao
  - Takeaways: the toys run on a tiny 8-bit microcontroller with a mask ROM and a few KB of RAM; the whole pet is a small set of byte-sized state variables (hearts, timers, counters). That is why we model a pet as a flat `PetState` of small integers and a once-per-minute `stepPet`.
  - Low-res LCD with a fixed row of status icons and sprite area, driven by 3 buttons.
- TamaTool (explorer/emulator, GPL-2): https://github.com/jcrona/tamatool/blob/master/README.md
- TamaLIB (hardware-agnostic emulation lib, GPL-2): https://github.com/jcrona/tamalib — notes LCD is 32x16 mono with 8 icons; MCU runs at 32 kHz; ROM is *not* provided by these projects.
- MCUGotchi: https://github.com/jcrona/mcugotchi/ ; libretro port: https://github.com/celerizer/tamalibretro (button mapping A=select, B=execute, C=cancel — the 3-button UI we mirror generically).
- We did not read, copy or link any ROM. License note: those emulators are GPL-2; nothing from them is in this repo.

## 2. Care/evolution mechanics from community wikis (used as *rules of thumb*, re-implemented from scratch)
- Care: https://tamagotchi.fandom.com/wiki/Care ; Gen-1 discipline write-up https://tamavault.com/devices/original-gen1/care-and-discipline/ ; Evolution https://tamagotchi.fandom.com/wiki/Evolution ; Training https://tamagotchi.fandom.com/wiki/Training ; first-gen cast/timings https://tamagotchi.fandom.com/wiki/Tamagotchi_(1996_Pet)/Character_list
- Rules we adopted (own numbers and names):
  - Hunger and happiness are hearts. Meals fill hunger (+1 weight); snacks fill happiness but add more weight and can cause sickness; a mini game raises happiness without weight.
  - An **attention call** (beep-beep + flashing icon) that is ignored for ~15 minutes becomes a **care mistake**. Mistakes are split into care (hunger/happy/sick/lights) and **discipline** mistakes (misbehaviour calls while both meters are full; answer with the scold icon, a scold with no call just costs a heart).
  - Poop builds up on a timer, un-cleaned poop raises sickness odds; medicine needs two doses; long untreated sickness or starvation kills.
  - Sleep schedule per stage; lights left on at bedtime is one care mistake per night.
  - Evolution tree: egg → baby → child → teen → adult; the branch is picked by care mistakes and discipline mistakes accumulated across child+teen; special/secret adults for perfect care or extra requirements (we add Gen 2 "perfect" and Gen 3 "mini-game wins").
  - Stage lengths: ~5 min egg, ~1 h baby, ~1 day child, ~2 days teen, adult for the lifespan.

## 3. 3D / design references (only referenced, nothing copied; model is built from scratch in Blender)
Search for egg-shaped keychain device models surfaced these Sketchfab entries. Licence shown on each page at time of search; none were downloaded or used:
- "Zeb" egg robot — CC Attribution — https://sketchfab.com/3d-models/zeb-1a68794ab6834f8e94d0f5de7e03a7af
- "Rainbow Friends RP Looky Pet Egg" — CC Attribution — https://sketchfab.com/3d-models/rainbow-friends-rp-looky-pet-egg-8add558158bd4ff599dbb3f539d14eea (third-party game IP; avoid)
- "Eggdog" — CC Attribution — https://sketchfab.com/3d-models/eggdog-793f7759fbcf4bfb910d9c9d2913f09b
- "Custom Egg-Shaped Coin Keychain CJ-P7A" (commercial listing; licence not checked) — https://sketchfab.com/3d-models/custom-egg-shaped-coin-keychain-cj-p7a-b11ae24ffe634e98b708be3d524a4cde
- Thingiverse / Printables were not searched in this pass. The queued high-quality Blender pass should check them for CC0 / CC-BY egg shells before borrowing anything.
- Design cues used generically: egg silhouette tapered at the top, flat face plate with a recessed LCD and bezel, 3 round buttons below the screen on a shallow arc, ball-chain keychain loop.
