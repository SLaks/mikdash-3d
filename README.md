# Mishkan 3D Visualizer — <bdi>משכן אהל מועד</bdi>

Interactive 3D WebGL visualizer of the <bdi>משכן</bdi> (Tabernacle) grounded in primary Torah <bdi>פסוקים</bdi>, Chazal (<bdi>שבת צ״ח ע״ב–צ״ט ע״א</bdi>, <bdi>מנחות צ״ח ע״ב</bdi>), <bdi>ברייתא דמלאכת המשכן</bdi>, and classical & expanded <bdi>מפרשים</bdi> (<bdi>רש״י</bdi>, <bdi>רמב״ן</bdi>, <bdi>אבן עזרא</bdi>, <bdi>רשב״ם</bdi>, <bdi>חזקוני</bdi>, <bdi>מלבי״ם</bdi>, <bdi>אברבנאל</bdi>).

## Key Features

- **Accurate 3D Geometry (`Three.js` + `React`):**
  - <bdi>חצר המשכן</bdi> (100 × 50 × 5 <bdi>אמות</bdi>) with 20-<bdi>אמה</bdi> centered eastern gate, pillars, and <bdi>אדני נחושת</bdi>.
  - <bdi>אהל מועד</bdi> (30 × 10 × 10 <bdi>אמות</bdi> interior; 48 <bdi>קרשים</bdi>, 96 <bdi>אדני כסף</bdi>, <bdi>בריחים</bdi>, 3 roof coverings with exploded view slider).
  - <bdi>פרוכת</bdi> (at X = -20) & <bdi>מסך</bdi> (at X = 0), <bdi>ארון</bdi> with <bdi>כפורת</bdi> & <bdi>כרובים</bdi>, <bdi>שלחן</bdi> with <bdi>לחם הפנים</bdi>, <bdi>מנורה</bdi>, <bdi>מזבח הזהב</bdi>, <bdi>כיור</bdi>.
  - <bdi>מזבח הנחושת</bdi> with a smooth inclined southern <bdi>כבש</bdi> ramp (**zero steps**, per Exodus 20:23).
- **Switchable <bdi>מפרשים</bdi> Opinions:** Toggle between R' Nehemiah vs. R' Yehuda (<bdi>קרשים</bdi> taper), miraculous U-bar vs. 3 straight bars (<bdi>בריח התיכון</bdi>), Rashi vs. Ramban (<bdi>יריעות</bdi> overhang), curved vs. straight diagonal <bdi>מנורה</bdi> branches, and <bdi>ארון</bdi> pole orientation — each with its <bdi>פסוק</bdi> trigger, derivation, and geometric delta.
- **Provenance Callouts:** Every component lists whether each detail is `Explicit (Pasuk)`, `Derived (Chazal / Mefarshim)`, or `Artistic / Unresolved`, with verified Sefaria links.
- **Bilingual UI:** Switch between English (`dir="ltr"`) and Hebrew (`dir="rtl"`), preserving core Torah/architectural Hebrew terminology with `<bdi>` isolation even in English mode.
- **Multi-Structure Registry:** Built around a parameterized registry (`mishkan` active; stubs ready for `bayis-rishon`, `bayis-sheni`, and `bayis-shlishi`).

## Local Development & Verification

```bash
npm install
npm run test:invariants
npm run build
```

`npm run test:invariants` runs all 29 source-cited geometric, halachic, provenance, opinion-toggle, and localization invariant tests in `tests/mishkan_invariants.test.mjs`.

`npm run build` outputs a purely static bundle with relative asset paths (`base: './'`) to `dist/`, ready for GitHub Pages subpath hosting.

## GitHub Pages Deployment

The included workflow `.github/workflows/deploy.yml` runs `npm run test:invariants`, builds `./dist`, copies `data/agent_managed.json` into `dist/data/agent_managed.json`, and deploys via GitHub Actions.

One-time setup in GitHub:
1. Open **Settings → Pages**.
2. Set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually from the **Actions** tab).
