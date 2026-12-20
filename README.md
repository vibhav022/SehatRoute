# SehatRoute

**AI-Powered Smart Healthcare Navigator & Cost Intelligence Platform** (HACKxCRAFT 2026 Round 2)

> **Speak. Discover. Compare. Plan.**

SehatRoute helps patients and families in India navigate verified care options, understand real treatment cost ranges with full provenance, audit hospital bills against CGHS & NPPA rules, check government scheme & NGO support, and coordinate family health records — in **English** and **Hindi**.

---

## 1. Three-Portal Architecture

```text
+-------------------------------------------------------------------------+
|                         SehatRoute React Client                         |
|   [Public: /, /login, /register, /privacy-consent]                      |
+-------------------+---------------------------+-------------------------+
| Patient & Family  | Doctor & Provider         | Admin Verification      |
| (/app/*)          | (/provider/*)             | (/admin/*)              |
| - Copilot         | - Facility Profile        | - Facility/Doctor Queue |
| - Discover & Map  | - Services & Pricing      | - Price Moderation      |
| - Cost & CareBskt | - Consult Slots & Visits  | - Schemes & NGOs        |
| - BillXray & Rx   | - Quotation Responses     | - Reviews, Blood & City |
| - Schemes & NGOs  |                           | - Audit Logs            |
| - Doctor Connect  |                           |                         |
| - Medical Vault   |                           |                         |
| - Family & Blood  |                           |                         |
+-------------------+---------------------------+-------------------------+
                                    |
                          HTTP-Only Session Cookie
                          (/api/* Express + TS)
                                    |
     +------------------------------+------------------------------+
     |                              |                              |
PostgreSQL (001–008)        Private File Storage           Gemini 3.5 Flash
(pgcrypto, audit_logs)      (PRIVATE_UPLOAD_DIR,           (PII-scrubbed,
                             HMAC signed tokens)            JSON Schema + Zod)
```

---

## 2. All 8 Implemented Phases

| Phase | Module | Key Capabilities |
| :--- | :--- | :--- |
| **0** | Foundation Skeleton | Monorepo, 3-portal layouts, EN/HI i18n, Emergency 112 banner, `NonDiagnosticNotice` |
| **1** | Data Foundation | PostgreSQL migrations, scrypt auth, RBAC, Admin & Provider queues, 19 CGHS services |
| **2** | CareCost Copilot | Voice/text EN/HI/Hinglish intake, <2ms 112 red-flag rules, PII scrubber, Gemini + fallback |
| **3** | Discovery Engine | Leaflet + OpenStreetMap map, Haversine distance, objective priority sliders, side-by-side compare |
| **4** | Cost Intelligence | CGHS Oct 2025 engine, offline ML P10/P50/P90 spread (`model_card.json`), Room-Rent Simulator, CareBasket, Quotes |
| **5** | BillXray & Rx/Lab | Private upload (magic-byte check), multimodal OCR, human confirmation gate, NPPA caps, CGHS bundled rules |
| **6** | Assistance | Deterministic `AyushmanMatch` (70+ Vay Vandana, PM-JAY, MP Niramayam, RAN/HMDG/PMNRF), verified NGOs |
| **7** | Consults, Vault & DPDP | Telemedicine 2020 rules (minor/caregiver), revocable time-limited doc shares, DPDP export & account delete |
| **8** | Family, Blood & Reviews | Adult opt-in family consent, eRaktKosh + masked donor matching, verified-visit reviews, Bhopal staged drafts |

---

## 3. Data Provenance & Synthetic Data Disclosures

- **CGHS Oct 2025 Benchmarks**: Anchored to CGHS OM `F.No. 5-16/CGHS(HQ)/HEC/2024(Part I)` dated `03.10.2025` (effective `13.10.2025`). Applies to CGHS-empanelled HCOs and eligible beneficiaries only — **not** a universal private hospital ceiling.
- **NPPA Legal Ceilings**: Coronary stents per Order `S.O. 1587(E)` (effective 1 Apr 2026: BMS ₹10,762.15, DES ₹39,186.03 excl. GST); Orthopaedic knee implants per Order `S.O. 6222(E)` (valid until 15 Jan 2027: ₹5,443.79–₹83,546.87 per component excl. GST).
- **AyushmanMatch (70+ & PM-JAY)**: Statutory guidance rules only; eligibility is never guaranteed by SehatRoute.
- **Blood Connect**: Links directly to official eRaktKosh live stock search (`https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/stockAvailability.cnt`).
- **Offline ML Model (`server/src/ml/model_card.json`)**: Trained on `4,000` **synthetic** episodes calibrated to CGHS Oct 2025 multipliers (`MAE = ₹5,922.61`, `RMSE = ₹15,481.38`, `R² (log) = 0.9877`, `80% coverage = 78.5%`, `Median Rel. Error = 13.23%`).
- **Demo Records**: Indore pilot facilities (`8`), Bhopal draft expansion facilities (`2`), doctors (`10`), NGO placeholders (`2`), and blood bank placeholders (`3`) are clearly labeled `DEMO SAMPLE` (`is_demo_synthetic = true`).

### External Data Readiness & Integration Status

| Source / Registry | Current Status in SehatRoute | Access / Integration Requirement |
| :--- | :--- | :--- |
| **OpenStreetMap / Nominatim** | **Live** (tile rendering in Leaflet + geocoding via `/api/facilities/geocode` with 24h cache) | Public OSM tile & Nominatim usage policy (`User-Agent` header, no bulk scraping) |
| **Google Gemini API (`@google/genai`)** | **Live when `GEMINI_API_KEY` is set** (consent-gated; falls back cleanly when unset) | Server-side `GEMINI_API_KEY` + explicit `ai_processing` user consent |
| **ABDM HFR (Health Facility Registry)** | **Locally maintained placeholder IDs** (`DEMO-HFR-*`) | Requires ABDM Sandbox/Production client credentials & HFR API onboarding |
| **NMC / NMR (National Medical Register)** | **Locally maintained verification metadata** (`nmr_pending` / `provider_confirmed`) | Requires authorized NMC/ABDM Healthcare Professionals Registry (HPR) API access |
| **AB PM-JAY (NHA)** | **Locally maintained deterministic rules & empanelment flags** | Official beneficiary verification at `beneficiary.nha.gov.in`; live API requires NHA partner authorization |
| **CGHS Oct 2025 Benchmarks** | **Locally maintained verified rate table** (11 CGHS-coded services + 8 `historical_research` non-CGHS reference estimates) | Published MoHFW Office Memorandum; no public REST API |
| **eRaktKosh (Blood Stock)** | **Direct external link** (`stockAvailability.cnt`) + local directory placeholders | Official live stock requires viewing eRaktKosh directly or authorized eRaktKosh API onboarding |

---

## 4. Medical Safety & Privacy Disclaimers

- **Non-Diagnostic Policy**: SehatRoute does not diagnose conditions, prescribe medicines, or replace a licensed physician. Emergency red-flag symptoms immediately escalate to **112**.
- **Telemedicine Practice Guidelines (2020)**: Only registered practitioners counsel or prescribe; minor consultations require an adult guardian; caregiver-initiated requests require explicit patient consent.
- **DPDP Rules, 2025 (G.S.R. 846(E)) Engineering Baseline**: Granular consent toggles, PII scrubbing before AI calls, private non-public document storage with HMAC-SHA256 signed download tokens, JSON data export, and full account + file deletion. *(Informational privacy-engineering baseline — not a legal certification.)*

---

## 5. Windows PowerShell Quickstart

```powershell
# 1. Configure environment
Copy-Item .env.example .env
# Edit .env with your DATABASE_URL (local PostgreSQL or Neon/Supabase) and optional GEMINI_API_KEY

# 2. Install dependencies
npm --prefix server install
npm --prefix client install

# 3. Run migrations & idempotent seeds (Phases 1–8)
npm run db:setup

# 4. Run automated unit & API integration tests
npm test

# 5. Start backend & frontend (in two terminals)
npm run dev:server
npm run dev:client
```

### Hackathon Demo Accounts (Seeded)
- **Admin**: `admin@sehatroute.demo` / `AdminDemo@2026`
- **Provider**: `provider@sehatroute.demo` / `ProviderDemo@2026`
- **Patient**: `patient@sehatroute.demo` / `PatientDemo@2026`

### Troubleshooting `503 DATABASE_UNAVAILABLE`
If the UI displays `503 DATABASE_UNAVAILABLE`, ensure PostgreSQL is running on `localhost:5432` (or update `DATABASE_URL` in `.env`) and run `npm run db:setup` from the repository root.
