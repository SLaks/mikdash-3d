# mikdash-3d — Mishkan 3D Visualizer

Interactive 3D visualizer for the משכן (Mishkan / Tabernacle) grounded in primary Torah sources, Gemara (`Shabbos 98b–99a`, `Menachos 98b`), `Baraisa d'Meleches HaMishkan`, and classical & expanded מפרשים (Rashi, Ramban, Ibn Ezra, Rashbam, Chizkuni, Malbim, Abarbanel).

## Multi-Structure Registry Architecture
- `mishkan` (**active & verified**) — Exodus 20:23, 25–27, 30, 36–40
- `bayis-rishon` (*planned stub*) — 1 Kings 6–7; 2 Chronicles 3–4
- `bayis-sheni` (*planned stub*) — Maseches Middos; Tamid; Rambam Hilchos Beis HaBechira
- `bayis-shlishi` (*planned stub*) — Yechezkel 40–48

## Verification
```bash
npm run test:invariants
```
Every invariant test cites the exact pasuk, Chazal, Baraisa, or מפרש it enforces — including the mandatory **zero-steps** constraint on the מזבח הנחושת (`Exodus 20:23`: smooth southern `כבש` ramp).

## GitHub Pages Setup
In **Settings → Pages → Build and deployment**, select **Source: GitHub Actions**. Every push to `main` runs the invariant unit tests before deploying via `.github/workflows/deploy.yml`.
