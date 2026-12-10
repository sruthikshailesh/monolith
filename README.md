# Monolith · Living above the ordinary

An interactive 3D website for **Monolith**, a fictional five-storey luxury residence. Visitors explore the building in 3D,
pick a floor, watch it open up into a floor plan, step inside a fully furnished 3D apartment, take a 360° room tour,
price a stay and book a viewing. Booking requests are emailed to the agency over Gmail SMTP, with an automatic
confirmation to the visitor.

Built for the Olentra Technologies Software Engineer Intern assignment.

```
monolith/
├── frontend/   Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · React Three Fiber · drei · three.js
└── backend/    Bun · Elysia · Nodemailer (Gmail SMTP with an app password)
```

## What the site does

| Step | Where | What happens |
| --- | --- | --- |
| 3D hero | `/` | Full-screen building in a city block (neighbouring towers, a tree-lined avenue with streetlights and traffic, a pocket park), lit by real HDRI skies. Top menu (About, Contact) and **Book a viewing**. Scrolling lights the floors from Level 1 up to the Level 5 penthouses. Drag to orbit. |
| Floor picker | `/` | Floor list on the left, or hover the building. Hovering shows a frosted widget with the floor's homes, areas, availability and nightly rate. Clicking lights that floor, dims the rest and shows a **Level N** card with **View floor plan**. |
| Floor opens | `/` → `/floors/N` | The floors above lift away, the chosen floor slides out and its walls fold into a 3D plan; the camera tilts overhead and the page hands over to the 2D floor view. |
| Floor view | `/floors/N` | Top-down plan of the floor (two homes and the lift core). Hover or tap a home for a card with type, area, bedrooms, bathrooms, balconies, aspect, price and availability. Sold homes are dimmed but still open. |
| Apartment plan | `/floors/N/ID` (e.g. `/floors/2/L2-A`) | Detailed 2D plan drawn from the room layout, with room labels, sizes, furniture, doors and windows, key numbers and **Book a viewing**. |
| 3D apartment + 360° tour | `/floors/N/ID` | A furnished 3D model of the apartment with scanned PBR floors, real furniture models, ceilings with downlights, curtains, art and soft shadows. Click a room on the plan, or a tab, and the camera flies in for a drag-to-look-around 360° view (6 to 9 rooms, tabbed). Each floor has its own design tier (below). |
| Billing | **Proceed with this residence** | An animated side panel with the nightly rate (rises with every floor), check-in/out, guests and a live breakdown: nights × rate, cleaning, 5% service, 12% GST, total. Continues into the booking request. |
| Contact / Book a viewing | Bottom of every page | Name, email, phone, preferred date, apartment and message. Sent to the Elysia backend, which emails the agency and sends the visitor a confirmation. |

Extras: day / sunset / night lighting switch, smooth camera moves between steps, loading screens, page transitions
(React `<ViewTransition>`), scroll-reveal animations, mobile layouts (tap-to-preview cards, bottom sheets), and
`prefers-reduced-motion` support.

**Floor tiers.** The design gets richer as the nightly rate rises:

| Level | Tier | Rate / night | What changes |
| --- | --- | --- | --- |
| 1 | Essential | ₹8,500 | Light oak floors, matte black fittings, walk-in shower |
| 2 | Classic | ₹10,250 | Natural oak parquet, reading armchair, bedroom bookshelf |
| 3 | Signature | ₹12,000 | Walnut floors, brushed brass, upholstered bed bench |
| 4 | Prestige | ₹13,750 | Herringbone oak, freestanding bathtub, wine cabinet, private balcony |
| 5 | Penthouse | ₹15,500 | Travertine floors, gold accents, baby grand piano, chandeliers, extra study and formal dining room, 11 × 2.6 m sky terrace (about 45% more space) |

**Pricing note.** Homes show both an availability status (for sale) and a nightly rate (for short stays), because the
brief asked for both a viewing booking and a per-night billing step. Sold homes can be viewed but not booked for a stay.
Rates: ₹8,500 a night on Level 1, rising ₹1,750 per floor to ₹15,500 on Level 5. All data lives in
`frontend/lib/building.ts`.

## Run it locally

Requirements: [Bun](https://bun.sh) 1.1+ and Node.js 20+ (npm).

```bash
# 1. Backend (http://localhost:4000)
cd backend
cp .env.example .env        # fill in GMAIL_USER, GMAIL_APP_PASSWORD, AGENCY_EMAIL
bun install
bun run dev

# 2. Frontend (http://localhost:3000), in a second terminal
cd frontend
cp .env.example .env.local  # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev
```

Without Gmail credentials the backend starts in **dry-run mode**: requests succeed and the emails are printed to the
console instead of sent, so the whole flow can be tried without an account.

Checks:

```bash
cd backend && bun test && bun run typecheck
cd frontend && npm run lint && npm run build
```

## Environment variables

Secrets live only in environment variables. `.env` files are git-ignored; only the `.env.example` templates are committed.

### backend/.env

| Variable | Required | Description |
| --- | --- | --- |
| `GMAIL_USER` | yes | Gmail address that sends the emails. |
| `GMAIL_APP_PASSWORD` | yes | 16-character Google **App Password** (not your normal password). Google Account → Security → 2-Step Verification → App passwords. |
| `AGENCY_EMAIL` | no | Inbox that receives booking requests. Defaults to `GMAIL_USER`. |
| `CORS_ORIGINS` | yes in production | Comma-separated frontend origins allowed to call the API, no trailing slash. `*` works as a wildcard for Vercel previews, e.g. `https://monolith-web.vercel.app,https://monolith-web-*.vercel.app`. Defaults to localhost:3000 plus those two. |
| `PORT` | no | Port to listen on. Defaults to `4000`; hosting platforms usually set it. |
| `MAIL_FROM_NAME` | no | Sender name. Defaults to `Monolith Residences`. |
| `SMTP_HOST` / `SMTP_PORT` | no | Default `smtp.gmail.com` / `465`. |
| `MAIL_DRY_RUN` | no | `true` logs emails instead of sending. Also on automatically when Gmail credentials are missing. |

**Email providers.** Gmail SMTP is the default. Railway (Free, Trial and Hobby plans) and Render's free tier block
outbound SMTP ports, so on those hosts set `MAIL_PROVIDER=brevo`, `BREVO_API_KEY` and `MAIL_FROM` (a sender
verified in Brevo, your Gmail address works) to send over HTTPS instead. `resend` with `RESEND_API_KEY` is also
supported. `RECIPIENT_EMAIL` and `FRONTEND_ORIGIN` are accepted as aliases for `AGENCY_EMAIL` and an extra
`CORS_ORIGINS` entry. `GET /health` shows which provider is active.

### frontend/.env.local

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | recommended | Public URL of the backend, e.g. `https://monolith-production-aedb8a4d.up.railway.app`. Defaults to that Render URL in production builds and `http://localhost:4000` in development. Baked in at build time, so redeploy after changing it. |

## Backend API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | `{ ok: true, mail: "smtp" \| "dry-run" }` |
| `POST` | `/api/bookings` | Body: `name`, `email`, `phone`, `preferredDate?`, `apartment?`, `message?`, `stay?` (`checkIn`, `checkOut`, `nights`, `guests`, `nightlyRate`, `total`). Validated with Elysia's `t` schema. Sends an HTML + text email to the agency (reply-to the visitor) and a confirmation to the visitor. Returns `{ ok: true }`, `422` on invalid input, `429` when rate-limited (5 requests per IP per 10 minutes), `502` if SMTP fails. |

User input is HTML-escaped in the email templates. Tests in `backend/src/app.test.ts` cover sending, the stay summary,
validation, SMTP failure and rate limiting with a fake mailer.

## Deploy

**Backend on Render** (Railway or Fly.io work the same way):

1. New → Web Service → connect this repository. Root directory: `backend`.
2. Runtime: Docker is not needed. Build command: `curl -fsSL https://bun.sh/install | bash && ~/.bun/bin/bun install`. Start command: `~/.bun/bin/bun src/index.ts`.
   (On Railway, Bun is detected automatically: build `bun install`, start `bun src/index.ts`.)
3. Add the environment variables: `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `AGENCY_EMAIL`, and `CORS_ORIGINS` set to your Vercel URL.
4. Deploy, then open `https://<your-backend>/health`. It should report `"mail": "smtp"`.

**Frontend on Vercel:**

1. New Project → import this repository. Root directory: `frontend`. Framework: Next.js (auto-detected).
2. Environment variable: `NEXT_PUBLIC_API_URL` = your backend URL (no trailing slash).
3. Deploy. Then make sure the backend's `CORS_ORIGINS` includes the final Vercel domain and redeploy the backend if you changed it.
4. Render's free tier sleeps after 15 idle minutes and needs up to a minute to wake. The booking form pings `/health` when it appears and retries for about 90 seconds, so the first request after a sleep still goes through.
4. Submit the contact form on the live site and check both inboxes.

## Architecture notes

- **One source of truth.** `frontend/lib/building.ts` holds floors, apartments, the room layout, furniture positions,
  walls with door and window openings, and pricing. The 3D building, the 2D plans, the 3D apartment and the billing
  panel are all generated from it.
- **3D building** (`components/home/BuildingScene.tsx`): concrete frames, staggered cantilevered balconies, wood slat
  screens, glass railings with planters, a tall vertical wood strip, a recessed lobby on a planted podium with shrubs and
  a crown. Each apartment has its own emissive material, animated in `useFrame` for the scroll reveal, hover, selection
  and dimming. Lighting presets blend smoothly between day, sunset and night.
- **3D apartment** (`components/apartment/ApartmentModel.tsx`): walls, skirting, door frames, windows and curtains
  are built from the plan's wall list; built-ins (kitchen, wardrobe, bath, bed, bookshelves, piano) are modelled in code
  so they fit to the centimetre; loose furniture, plants and lamps are Poly Haven glTF models. Materials come from the
  floor's tier. Ceilings and downlights appear when you step into a room. Lighting is an interior HDRI plus a sun
  through the windows, with N8AO ambient occlusion, bloom and AgX tone mapping (`components/three/shared.tsx`).
- **Surroundings** (`components/home/Surroundings.tsx`): towers, road, sidewalks, trees, streetlights and cars, kept
  outside the orbit path so the camera never clips them. Tower windows glow at dusk and night.
- **Rendering.** Pages are statically prerendered (`generateStaticParams`); WebGL components load client-side with
  `next/dynamic` so first paint is fast.
- **Backend** (`backend/src`): `app.ts` builds the Elysia app around an injected mailer, which keeps it testable;
  `mailer.ts` wraps Nodemailer (or the dry-run logger); `templates.ts` renders the emails; `rateLimit.ts` is a small
  in-memory limiter.

## Assets and credits

All third-party assets are **CC0 (public domain)** from [Poly Haven](https://polyhaven.com), optimised for the web
(meshopt geometry, 512 px WebP textures for models, 1k WebP for surfaces):

- 3D models in `frontend/public/models/`: modern_arm_chair_01, mid_century_lounge_chair, modern_coffee_table_01,
  coffee_table_round_01, side_table_01, potted_plant_01, potted_plant_02, potted_plant_04, modern_ceiling_lamp_01,
  Chandelier_03, ceramic_vase_01, dining_chair_02, modern_wooden_cabinet, street_lamp_01, shrub_02, tree_small_02.
- Textures in `frontend/public/textures/`: laminate_floor_02, rectangular_parquet, wood_floor, herringbone_parquet,
  marble_01, long_white_tiles, concrete_slab_wall, white_plaster_02, asphalt_02, large_floor_tiles_02, leafy_grass,
  wood_floor_deck.
- HDRIs (city, sunset, night, apartment): Poly Haven skies packaged by [`@pmndrs/assets`](https://github.com/pmndrs/assets) (CC0).
- Everything else (building, kitchen, wardrobe, bed, bath, piano, cars, neighbour towers, marble veining, fabric weave,
  wood slats, window grids, artwork) is modelled or drawn procedurally in code.
- The building's look was inspired by a reference image of a contemporary apartment tower, and the apartment layout by a
  reference top-down render of a one-bedroom plan, both supplied privately for this assignment. Neither image is
  included in the repository.
- Fonts: [Manrope](https://fonts.google.com/specimen/Manrope) (display) and
  [Inter](https://fonts.google.com/specimen/Inter) (body) via `next/font/google` (SIL Open Font License).
- Libraries: Next.js, React, three.js, @react-three/fiber, @react-three/drei, @react-three/postprocessing, Tailwind CSS, Elysia, Nodemailer (all MIT).
