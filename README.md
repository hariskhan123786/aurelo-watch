# AURELO — Luxury Watch Template

Scroll-driven luxury watch website template by **CodeWithHaris**.
Scroll karo — watch khud rotate hoti hai, phir exploded view mein khul jati hai.

## Features

- **Scroll rotation** — 96-frame canvas sequence (`frames/`), GSAP ScrollTrigger pinned hero
- **Exploded view** — 192-frame sequence (`frames2/`), parts floating in light
- Horizontal gallery, collection cards with product modal (quantity + book now)
- Private-viewing booking form with validation (saved in browser `localStorage`)
- Demo admin panel — bookings list, add/edit/delete products, stats
- Lenis smooth scroll, custom cursor, preloader, gold-on-black luxury theme
- **Gold glow particles** — fine gold dust drifting up through the black background with a soft breathing halo behind the watch (canvas, pauses off-screen, respects `prefers-reduced-motion`)
- Fully responsive, `prefers-reduced-motion` respected

## Run locally

Frames load hone ke liye local server zaroori hai (file double-click se nahi chalega):

```bash
npx serve .
# ya VS Code Live Server
```

Phir browser mein `http://localhost:3000` kholo.

## Structure

```
index.html                  poori website (HTML + CSS + JS, ek file)
frames/                     96 rotation frames (WebP) + manifest.json
frames2/                    192 exploded frames (WebP) + manifest.json
watch-rotating-1080p.mp4    source video — rotation
watch-exploded-1080p.mp4    source video — exploded
```

Videos source files hain; website unhi se bane frame sequences chalati hai
(canvas par scroll ke sath frame badalta hai, is liye scrubbing smooth hai).

## Customize

- **Brand / text / prices** — `index.html` mein seedha edit karo
- **Products** — Admin panel se add/edit karo, ya code mein `defaults` array badlo
- **WhatsApp number** — `index.html` ke akhir mein `wa.me/...` link apna number lagao
- **Frames** — apni video se frames nikalo, `frames/` mein `frame_0001.webp` naming rakho,
  `manifest.json` mein count update karo

## Notes

- Admin panel **demo hai** (front-end only, data isi browser mein rehta hai).
  Asal store ke liye secure backend login + database connect karna hoga,
  aur demo password launch se pehle lazmi badalna.
- Booking form front-end only hai — real requests ke liye WhatsApp,
  Formspree ya apna backend connect karo.
- Gallery/collection photography illustrative stock (Unsplash) hai —
  launch se pehle apni photos lagao.

Template by CodeWithHaris.

## Before you launch (checklist)

- [ ] Replace the placeholder WhatsApp number (`923000000000` in `index.html`) with your real business number
- [ ] Change the demo admin credentials and connect a secure backend
- [ ] Connect the booking form to WhatsApp / Formspree / your backend
- [ ] Replace stock photography, brand text and prices with your own
