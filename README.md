# Nig-Pet

Original egg-shaped virtual pet handheld in 3D (Vite + TypeScript + Three.js). Three generations with their own pets, evolution trees and shell colours, save slots, and time that passes while the tab is closed. Not affiliated with any toy maker; all art, names and sounds are original.

- **Play:** `npm install && npm run dev` then open http://127.0.0.1:5194/ (or `./play.sh`, `play.bat`).
- **Buttons:** click the 3 buttons or press **A** (select) / **B** (confirm) / **C** (cancel; Gen 2: swap pet on the main screen). Drag to turn the egg.
- **Icons (top row, bottom row):** meal/snack, lights, play, medicine, clean, scold, status, and the attention bell. Beep-beep means your pet is calling.
- **Saves:** 3 slots per generation in `localStorage` (`nigpet:v1:<gen>:<slot>`). Offline catch-up applies the elapsed time (capped at 12 h) on load; "Pause time" freezes it. Export/Import JSON from the menu or side panel.
- **Tests:** `npm test` (vitest: care, evolution, catch-up, saves). **Model:** `npm run model` (headless Blender → `public/models/handheld.glb`).
- See `RESEARCH.md` for sources. v0.1 is intentionally lean; a high-quality Blender pass is planned after playtest.
