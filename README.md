<div align="center">

<img src="public/brand/niyamvani-logo-custom.png" alt="NiyamVani — Rules, made clear." width="420" />

### Friendly food-licence guidance for Indian home kitchens, bakeries & small businesses.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-niyam--vani.vercel.app-214B3B?style=for-the-badge)](https://niyam-vani.vercel.app/)
[![EY Techathon 7.0](https://img.shields.io/badge/EY%20Techathon%207.0-Problem%20Statement%203-C87958?style=for-the-badge)](https://github.com/mridulrajgaria/NiyamVani)
[![FSSAI 2026](https://img.shields.io/badge/FSSAI%20Rules-April%202026-E8B95F?style=for-the-badge&labelColor=29352E)](https://niyam-vani.vercel.app/)

**[Try it live →](https://niyam-vani.vercel.app/)** &nbsp;·&nbsp; **[How to use](#-how-to-use-niyamvani-no-tech-skills-needed)** &nbsp;·&nbsp; **[Run on your laptop](#-run-it-on-your-computer)** &nbsp;·&nbsp; **[Technical docs](ARCHITECTURE.md)**

</div>

---

<p align="center">
  <img src="public/images/hero-msme-owner.jpg" alt="Indian food business owner packing homemade snacks in her kitchen" width="760" />
</p>

## What is NiyamVani?

Running a food business in India means figuring out **which FSSAI licence you need**, **which papers to arrange**, and **what changed in the April 2026 rules** — without getting lost in confusing government PDFs.

**NiyamVani turns a simple conversation into a clear checklist.**

You just tell us what food you make (in **English, Hindi, or Hinglish** — by typing, speaking, or uploading a photo of a paper), and NiyamVani shows you:

- ✅ **Which licence fits your business** (Basic Registration, State Licence, or Central Licence)
- 📋 **Which papers you need** — and *why* each one is asked
- ⚠️ **If something doesn't match** between what you said and what a document shows
- 🖨️ **A clean practice form** you can print and review before applying on the official FoSCoS portal

> **Friendly note:** NiyamVani is a **guidance and preparation helper** — it does not submit official government applications or issue licences.

---

## Which Licence Fits Your Business? (April 2026 Rules)

<p align="center">
  <img src="public/images/business-stages-banner.jpg" alt="Three stages of Indian food businesses: home kitchen, growing storefront, and larger facility" width="780" />
</p>

| Licence Type | Best for | Key Limit (effective 1 Apr 2026) |
| :--- | :--- | :--- |
| **Basic Registration (Form A)** | Home kitchens, small snack makers, tiny shops | Yearly sales **up to ₹1.5 Cr** *(single state, small output)* |
| **State Licence (Form B)** | Growing bakeries, cloud kitchens, medium units | Sales **₹1.5 Cr – ₹50 Cr** *or* making **over 100 kg/L per day** |
| **Central Licence (Form B)** | Big brands, exporters/importers, multi-state units, online platforms | Sales **over ₹50 Cr**, *or* imports/exports / multi-state / e-commerce platforms |

---

## 🚀 How to Use NiyamVani (No Tech Skills Needed)

Open **[niyam-vani.vercel.app](https://niyam-vani.vercel.app/)** and follow these 5 simple steps:

### Step 1 — Start on the Overview screen
Type one simple sentence about your food business (or tap one of the ready-made starter examples):
> *"My name is Kavita. I make homemade snacks in Jaipur with ₹40 lakh yearly sales."*

Don't want to type? Click **Try SwadGhar Homemade Snacks** to explore a complete sample story right away!

### Step 2 — Chat or speak in **Help Desk**
- Tap the **microphone button** and speak naturally in English, Hindi, or Hinglish — or just type.
- Answer the quick yellow **Next:** question card using **Yes / No** buttons.
- Every time you share or change something (like switching from an owned kitchen to a rented one), NiyamVani updates your licence recommendation right away and shows a clear **Updated after your last change** banner.

### Step 3 — Check **Requirements**
See everything neatly colour-coded so you can read it in seconds:
- **Green (`✓ Ready`)** — Already done
- **Terracotta (`! Still missing` / `? Needs checking`)** — Needs your attention
- **Mustard (`◔ May apply`)** — Depends on one quick detail
- **Paper (`— Not needed`)** — Safe to skip for now

Tap **"Why does this apply?"** on any item for a plain-language explanation. *(Judges & auditors can also expand **"For auditors: inspect rule check"** to see the exact rule ID, checked facts, and official source clause.)*

### Step 4 — Prepare **Your Papers**
- Tick off papers as you arrange them using **I have this ready**.
- Or click **Upload PDF or Photo** to scan a real document.
- No file handy? Try either built-in sample right inside the app:

| FY26 Sales Projection Sheet | Ashwagandha Laddoo Label |
| :---: | :---: |
| <img src="public/images/sample-sales-projection.jpg" alt="Sample FY26 sales projection sheet" width="260" /> | <img src="public/images/sample-herbal-label.jpg" alt="Sample herbal laddoo product label" width="260" /> |
| Tests reading ₹1.65 Cr turnover & catching mismatches safely without overwriting confirmed info. | Tests reading a product packet photo & flagging health-claim checks for an officer. |

### Step 5 — Check **Business Details** & Print **Application Preview**
- Fix any detail inline inside **Business Details** — everything recalculates immediately.
- Open **Needs Official Help** (inside Help Desk) for ready questions to ask your local food safety officer if anything needs human confirmation.
- Open **Application Preview** to save a copy or **Print / PDF** a clean draft before visiting the official FoSCoS portal.

---

## 🔒 Privacy & Safety

- **No account needed and no server database.** Your progress stays right inside your own browser (`localStorage`).
- **Uploaded files aren't saved to disk** — PDFs, images, and voice notes are read in memory and discarded immediately.
- **No silent overwrites** — if a document disagrees with what you typed, NiyamVani keeps *both* values and asks you which one is right.
- **Safe fallbacks** — if the AI service is unavailable or unconfigured, NiyamVani automatically switches to its built-in offline helper and clearly tells you.

---

## 💻 Run It on Your Computer

You only need **Node.js 20+** installed.

```bash
# 1. Download and open the project
git clone https://github.com/mridulrajgaria/NiyamVani.git
cd NiyamVani

# 2. Install packages
npm install

# 3. (Optional) Add your free Gemini API key for live voice & photo reading
cp .env.example .env.local
# Open .env.local and paste GEMINI_API_KEY=your_key_here

# 4. Start the app
npm run dev
```

Now open **http://localhost:3000** in your browser! *(Even without a Gemini API key, the app still works using built-in offline parsing.)*

---

## 🧪 Checks & Developer Docs

For judges and developers who want to inspect how NiyamVani works under the hood:

```bash
npm run test:regulatory   # 24 regulatory, citation, conflict & DecisionTrace tests
npm run test:profile      # 14 multi-turn conversation & profile merge tests
npm run eval              # Offline evaluation suite
npm run typecheck         # TypeScript check
npm run build             # Production build
```

- **Built with:** Next.js 15 · React 19 · TypeScript · Tailwind CSS v4 · Google Gemini API (`gemini-3.5-flash-lite`) · Deterministic tri-valued rule engine
- **Deep dive:** Read [ARCHITECTURE.md](ARCHITECTURE.md) for the full technical design and [CHANGELOG.md](CHANGELOG.md) for project milestones.

---

<div align="center">

Made with care for **EY Techathon 7.0 — Problem Statement 3** &nbsp;·&nbsp; *Rules, made clear.*

</div>
