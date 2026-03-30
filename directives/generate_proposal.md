---
description: SOP untuk generate PDF Proposal Penawaran Digivise
---

# Directive: Generate Proposal PDF

## Goal
Generate PDF proposal penawaran klien (11 halaman, pitch deck style) dari input JSON yang dikirim Lovable via ngrok tunnel.

## Arsitektur

```
Lovable (UI)
    │  POST /v1/generate  { clientName, serviceType, ... }
    │  Header: X-API-Key (jika API_KEY di-set)
    ▼
server.js  (Express + Helmet + Rate Limit + Zod validation)
    │  Middleware: CORS whitelist, API key auth, rate limiting, request ID
    │  Validates payload via Zod schema
    │  calls generateProposal(data)
    ▼
execution/generate_proposal.js
    │  1. Resolve modules via serviceType
    │  2. Call content_modules.js helpers
    │  3. Build ejsPayload (with LIMITS constants)
    │  4. Render EJS template → HTML
    │  5. Puppeteer (pooled browser) → PDF
    ▼
execution/content_modules.js  ← library konten per modul
templates/proposal_template.ejs / proposal_template_b.ejs
output/{clientName}_{timestamp}.pdf
```

### API Endpoints (v1)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check (no auth) |
| GET | `/v1/ngrok-url` | Active ngrok tunnel URL |
| POST | `/v1/generate` | Generate PDF (stricter rate limit) |
| GET | `/v1/download/:file` | Download PDF (path traversal protected) |
| GET | `/v1/list` | List generated PDFs |
| POST | `/v1/preview` | HTML preview (no PDF) |

Old endpoints (`/generate`, `/download/:file`, `/list`, `/preview`) redirect to `/v1/*` for backward compatibility.

### Security

- **API Key Auth**: Set `API_KEY` env var → requests must include `X-API-Key` header
- **Rate Limiting**: Global (30/min) + stricter for `/v1/generate` (10/min), configurable via env
- **CORS Whitelist**: Set `CORS_ORIGINS` env var (comma-separated)
- **Path Traversal**: `/download` validates resolved path stays inside output dir, only `.pdf` allowed
- **Error Sanitization**: 500 errors never expose stack traces or internal details
- **Structured Logging**: Pino with request IDs for traceability
- **Graceful Shutdown**: SIGTERM/SIGINT close HTTP + browser pool cleanly

### Layout Constants (LIMITS)

Defined in `generate_proposal.js` → `LIMITS` object:
- `KEY_FINDINGS: 4`, `CHALLENGES: 5`, `KPIS: 5`, `WORKFLOW_STEPS: 5`, `SCOPE_CATEGORIES: 6`, `PRICING_PLANS: 5`

### Browser Pool

Puppeteer browser instance is reused across requests (not launched per-request). Auto-recovers on disconnect. Closed during graceful shutdown.

---

## Service Type System

Setiap proposal dikaitkan dengan satu dari tiga modul layanan.
Field: `serviceType: "digital" | "creative" | "bundling"` (default: `"digital"`).

| `serviceType` | `modules.digital` | `modules.creative` | Keterangan |
|---|---|---|---|
| `"digital"` | ✅ | ❌ | Performance Marketing only |
| `"creative"` | ❌ | ✅ | Creative Production only |
| `"bundling"` | ✅ | ✅ | Kedua modul aktif |

**Logic di `generate_proposal.js`:**
```js
const isDigital  = serviceType === 'digital'  || serviceType === 'bundling';
const isCreative = serviceType === 'creative' || serviceType === 'bundling';
const modules = { digital: isDigital, creative: isCreative };

// Validasi wajib
if (!modules.digital && !modules.creative) throw Error('Invalid serviceType');
```

---

## Content Modules (`execution/content_modules.js`)

File ini adalah **library konten default** per modul. Dipanggil oleh `generate_proposal.js`.
Tidak menyentuh CSS, layout, atau template HTML.

| Helper Function | Digunakan untuk |
|---|---|
| `getExecutiveSummary(modules)` | Teks paragraf Executive Summary (Page 2) |
| `getExecBadges(modules)` | Badge pills di bawah Executive Summary |
| `getKeyFindingsIntro(modules)` | Paragraf pembuka Client Context (Page 3) |
| `getKeyFindings(modules)` | 4 item Key Findings (Page 3) |
| `getKPIs(modules, incomingKpis)` | Filter/generate KPI, max 5 (Page 5) |
| `getKPISubtitle(modules)` | Label sub-baris Page 5 |
| `getWorkflow(modules, incomingWorkflow)` | 5-step workflow (Page 6) |
| `getWorkflowLabel(modules)` | Label sub-baris Page 6 |
| `getScopeCategories(modules, incomingScope)` | 4 kategori Scope of Work (Page 8) |
| `getScopeSubtitle(modules)` | Subtitle Page 8 |
| `getBundlingPositioningCopy(modules)` | Kalimat info di atas pricing cards (Page 9) |
| `getTermsExtraItems(modules)` | Item tambahan di Terms klien (Page 10) |

**Priority logic (per field):** Caller-supplied data > module defaults.

---

## Urutan Halaman

1. Cover
2. Executive Summary
3. Client Context & Key Findings
4. Business Challenges
5. Objectives & KPI
6. Workflow
7. Digivise Approach
8. Scope of Work
9. Pricing & Commitment
10. Terms & Expectations
11. Thank You *(static — hardcoded: phone +62 877-2277-7702, website digiviseeducation.com, Arcamanik, Kota Bandung)*

---

## Deskripsi Layout CSS (Re-design Density & Hierarchy)

- **Grid & Alignment**: Template menggunakan CSS grid modular dengan rata tengah untuk margin lebar (12-column support), memberikan efek napas yang baik pada bagian kiri-kanan serta meminimalisir excess bottom space (empty white space di akhir halaman).
- **Typography & Scale**: Penggunaan *massive headlines* (36-80px) untuk judul halaman & stat numbers (*+50 Brands* & *+70% Conversion*) dan list font 13-14pt agar proposal terasa lebih elegan dan padat (*denser*).
- **Consistent Heights**: Layout seperti Pricing Cards (Page 9), Objectives (Page 5), dan Client Context Cards (Page 3) menggunakan width/height proporsional atau Flexbox equal height, memastikan bentuk tidak bolong saat baris berikutnya terisi.
- **Halaman 2 (Executive Summary)**: Angka stat yang massive, teks executive summary dipadatkan, badge adaptif di akhir summary.
- **Halaman 3 (Client Context)**: Kolom cards lime-green 2x2.
- **Halaman 4 (Business Challenges)**: Grid 2x2 kartu orange padat berserta icon.
- **Halaman 6 (Workflow)**: Timeline berbentuk zigzag padat. 
- **Halaman 9 (Pricing)**: Card dilebarkan agar bersandingan proporsional, font harga diperbesar, lists dibatasi padat.
- **Halaman 10 (Terms)**: Grid 2x2 kotak bersandingan equal size (flex layout).

---

## Empty Data & Fallback System

Sistem API didesain *bulletproof* terhadap placeholder error yang sering dikirim client (contohnya Lovable AI UI yang mengirim struktur array tapi string kosong).

- Jika fields masuk berupa nilai kosong murni seperti `""`, `[]`, atau object dengan sub-value kosong (ex: `["", " "]`), parser `hasText(str)` dan `hasContentArray(arr)` di `/execution/generate_proposal.js` akan mengembalikan `false`.
- Nilai yang gagal test content akan langsung dialihkan secara otomatis *(fallback fallback)* untuk meload `DUMMY_DATA` (yaitu module default dari `content_modules.js`).
- API Preview (`POST /preview`) dan Generate (`POST /generate`) sekarang berbagi pipeline data mapping yang identik agar *what-you-see-is-what-you-get*.
- **Halaman 5 (Objectives & KPI)**: Objectives dalam border orange. KPI 2-kolom grid. Max 5 KPI. Label sub-baris adaptif per modul.
- **Halaman 6 (Workflow)**: Zigzag — lingkaran orange bernomor 1–5, alternatif kiri/kanan, connected garis vertikal. Tepat 5 step.
- **Halaman 7 (Digivise Approach)**: Ikon clipboard. Pill rows purple. Footer teks. *(Konten statis — tidak dipengaruhi modul)*
- **Halaman 9 (Pricing & Commitment)**: 3 pricing cards. Bundling: ada kalimat positioning copy di atas cards.
- **Halaman 10 (Terms)**: Grid 2×2. Creative: tambahan item di responsibilities klien.

---

## Inputs (JSON payload ke `POST /generate`)

```json
{
  "clientName": "string — WAJIB",
  "serviceType": "digital | creative | bundling — default: digital",
  "tagline": "string",
  "stats": {
    "brands": "string — e.g. '+50 Brands'",
    "conversionRate": "string — e.g. '+70% Conversion Rate'"
  },
  "executiveSummary": "string — override teks Executive Summary",
  "keyFindingsIntro": "string — override paragraf pembuka Client Context",
  "keyFindings": [
    { "icon": "emoji", "label": "string", "desc": "string" }
  ],
  "challenges": [
    { "icon": "emoji", "title": "string (UPPERCASE)", "desc": "string" }
  ],
  "objectives": ["string"],
  "kpis": [
    {
      "label": "string",
      "desc": "string",
      "type": "digital | creative (opsional — untuk filter hybrid bundling)"
    }
  ],
  "workflow": {
    "subtitle": "string",
    "steps": [
      { "num": 1, "label": "string", "desc": "string" }
    ]
  },
  "approach": {
    "subtitle": "string",
    "points": ["string"],
    "footer": "string"
  },
  "scopeOfWork": {
    "categories": [
      {
        "title": "string",
        "group": "shared | digital-only | creative-only (opsional — untuk filter modul)",
        "items": [
          { "text": "string", "tag": "INCLUDED | OPTIONAL | PHASE 2" }
        ]
      }
    ]
  },
  "pricing": {
    "plans": [
      {
        "name": "string — e.g. 'BASIC PLAN'",
        "price": "string",
        "commitment": "string",
        "features": [
          { "text": "string", "included": true }
        ]
      }
    ]
  },
  "terms": {
    "digivise": { "title": "string", "items": ["string"] },
    "client": { "title": "string", "items": ["string"] }
  }
}
```

---

## Tools / Scripts

| File | Peran |
|---|---|
| `server.js` | Express webhook — menerima POST dari Lovable |
| `execution/generate_proposal.js` | Core — service module logic + PDF generator |
| `execution/content_modules.js` | Library konten default per modul |
| `templates/proposal_template.ejs` | Satu template HTML (jangan duplikasi) |

---

## Output

- PDF disimpan di `output/{clientName}_{timestamp}.pdf` (dikonfigurasi via `OUTPUT_DIR` di `.env`)
- Server response: `{ success: true, pdfPath, filename, downloadUrl }`
- `downloadUrl` otomatis pakai ngrok URL jika tunnel aktif, fallback ke `localhost`

---

## Cara Menjalankan

### 1. Install dependencies (sekali saja)
```bash
npm install
```

### 2. Test generate PDF langsung (dummy data)
```bash
node execution/generate_proposal.js
# PDF muncul di output/
```

### 3. Jalankan server + ngrok (satu perintah)
```bash
npm run tunnel
```

Atau dua terminal terpisah:
```bash
# Terminal 1:
node server.js

# Terminal 2:
ngrok http 3000
```

### 4. Ambil URL ngrok aktif
```bash
curl http://localhost:3000/ngrok-url
# → { "ngrokUrl": "https://xxxx.ngrok-free.app", "generateEndpoint": "..." }
```

### 5. Test endpoint
```bash
# Digital:
curl -X POST https://<ngrok-url>/generate \
  -H "Content-Type: application/json" \
  -d '{"clientName":"Test", "serviceType":"digital"}'

# Creative:
curl -X POST https://<ngrok-url>/generate \
  -H "Content-Type: application/json" \
  -d '{"clientName":"Test", "serviceType":"creative"}'

# Bundling:
curl -X POST https://<ngrok-url>/generate \
  -H "Content-Type: application/json" \
  -d '{"clientName":"Test", "serviceType":"bundling"}'
```

### 6. Preview HTML (tanpa generate PDF)
```bash
curl http://localhost:3000/preview/Test_Client_2026-02-24T04-00-00.pdf
# → membuka HTML di browser (endpoint GET /preview/:filename)
```

---

## Capacity Guards (penting untuk layout)

| Slide | Max item | Dijaga oleh |
|---|---|---|
| Key Findings (Page 3) | 4 | `generate_proposal.js` → `.slice(0,4)` |
| Business Challenges (Page 4) | 5 | Template EJS → `Math.min(length, 4)` + 5th centered |
| KPI (Page 5) | 5 | `content_modules.js` → `.slice(0,5)` |
| Workflow steps (Page 6) | 5 | `generate_proposal.js` + template → `.slice(0,5)` |
| Scope categories (Page 8) | 4 | Content_modules returns max 4 blok |

---

## Edge Cases & Learnings

- Semua field selain `clientName` opsional — template fallback ke default modul
- `serviceType` tidak valid → server throw Error dengan pesan jelas (tidak crash silent)
- CORS aktif — Lovable bisa POST dari domain manapun
- `downloadUrl` di response otomatis menggunakan ngrok URL jika tunnel aktif
- `/ngrok-url` endpoint mengembalikan 503 jika ngrok tidak berjalan (bukan error fatal)
- Puppeteer butuh waktu ~5-8 detik untuk generate PDF (termasuk render + network idle)
- Output dir `output/` dibuat otomatis jika belum ada
- Jika ngrok disconnect, cukup jalankan ulang `ngrok http 3000` — server tidak perlu restart
- Untuk URL statis, gunakan ngrok custom domain: `ngrok http --domain=yourdomain.ngrok.app 3000`
- `kpis[].type` ("digital" | "creative") hanya diperlukan jika `serviceType: "bundling"` dan ingin filter KPI hybrid; jika tidak diisi semua KPI dipakai
- `scopeOfWork.categories[].group` ("shared" | "digital-only" | "creative-only") hanya diperlukan jika ingin filter scope per modul; jika tidak diisi semua kategori ditampilkan

---

## Default-Fill Logic (Field Opsional)

Sejak update 2026-02-25, field-field berikut otomatis diisi default jika Lovable tidak mengirimnya:

### Pricing (`pricing.plans[].features` & `.commitment`)
- Jika `plans` dikirim tapi **tanpa `features`** → diisi dari `DEFAULT_PLAN_FEATURES[serviceType][tierIndex]`
- Jika `plans` tidak dikirim sama sekali → pakai DUMMY_DATA pricing lengkap
- Format `features` yang diterima: `string[]`, `{text, included}[]`, atau tidak ada
- Tier mapping: plan index 0 = Basic, 1 = Standard, 2 = Premium (per `serviceType`)
- Lovable **cukup kirim**: `{ name, price, commitment }` — features otomatis terisi

### Approach (`approach.subtitle`, `.points`, `.footer`)
- Jika `approach` tidak dikirim → pakai default Digivise Approach
- Jika `approach` dikirim sebagian → field yang kosong diisi default

### Terms (`terms.digivise`, `terms.client`)
- Jika tidak dikirim → pakai default (3 item tiap kolom)
- `termsExtraItems` dari modul creative otomatis di-merge ke `client.items`

### Stats (`stats.brands`, `stats.conversionRate`)
- Default: `'+50 Brands'`, `'+70% Conversion Rate'`
- Override per field: hanya field yang dikirim yang ter-override

### Tagline
- Default: `'DIGIVISE EDUCATION'`
- Override: kirim field `tagline`
