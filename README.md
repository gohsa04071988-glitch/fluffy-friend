# Fluffy Friend: Wonder House 🐾

A cozy care game for children aged 3–8. No losing, no ads, no accounts, no network.
Feed, wash, play, rest — and watch a small ginger cat make your house his home.

**Status: public beta `v0.9.0-beta.1`.** Feature-complete, device-testing in progress.
Feedback and bug reports are welcome via [Issues](../../issues).

## Play

- **Story & choose a friend** — how Ryzhik arrived, then pick Ryzhik (ginger) or Druzhok (grey).
- **Kitchen** — bowl (one fill lasts many meals), yarn ball with real rolling physics, a teasing butterfly.
- **Bathroom** — scrub with the sponge, rinse under the shower, dry with the towel.
- **Playroom** — feather pendulum, yarn chase, two mini-games (pop bubbles, find pairs).
- **Bedroom** — night lamp, pull the quilt up, breathing lullaby, real sleep.
- **Meadow** — tap the window, water buds with the can, grow flowers, upgrade the house.
- **Life outside** — day/night cycle, rain / snow / wind / rainbow, Ulya the snail delivers letters.
- **Diary & sticker album** — everything recorded is something that actually happened.
- **Grown-ups** — arithmetic-gated panel: live needs, sleep timing, break reminders, quiet mode,
  self-check, save verification, reset. Numbers live only here, never on the child screen.

Every room is reachable by visible doors. Nothing punishes, nothing locks, nothing waits on a timer
the child cannot see. The pet leads; buttons stay out of the child's way.

## Run locally

Plain files, no build step, no dependencies.

```bash
# any static server works; PWA + service worker need http(s), not file://
python3 -m http.server 8080
# then open http://localhost:8080/