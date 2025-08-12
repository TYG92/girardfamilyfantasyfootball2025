# Family Fantasy Football (Custom League)

Dark-mode React app for your family league: draft with private rankings, weekly scoring, leaderboards, trades with Tyler approval, and season history.

## Quick Start (Local)

```bash
# Node 18+ recommended
npm install
npm run dev
```

Open http://localhost:5173

## Deploy to Vercel

1. Create a new GitHub repo (or use an existing one).
2. Push this project:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin <your-repo-url>
   git push -u origin main
   ```
3. Go to https://vercel.com/new and **Import Git Repository**.
4. Framework Preset: **Vite** (Vercel detects automatically).
5. Root directory: this repo’s root (where `package.json` is).
6. Click **Deploy**. In ~60 seconds you’ll get a live URL.

### Notes
- State persists in the browser via `localStorage` (key: `family-ff-app-v7`). There’s a **Settings → Backup/Restore** to export/import JSON.
- Rankings are private **per current user** only on the same device. There’s no server auth.
- Tyler must be selected as the current user to approve/reject trades.
- To host behind a custom domain, add it in your Vercel project settings.

## Project Structure

- `src/App.jsx` — main app (UI + logic)
- `src/main.jsx` — React bootstrap
- `src/index.css` — Tailwind styles
- `index.html` — Vite entry
- `tailwind.config.js`, `postcss.config.js` — Tailwind config
- `package.json` — dependencies & scripts

Enjoy!
