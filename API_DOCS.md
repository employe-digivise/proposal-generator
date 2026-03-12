# Proposal Generator — API Documentation

> **Base URL (local):** `http://localhost:3000`  
> **🟢 Ngrok Aktif (2026-02-25):** `https://c6e1-182-10-97-167.ngrok-free.app`

---

## Ringkasan Endpoint

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/health` | Cek status server |
| `GET` | `/ngrok-url` | Ambil URL ngrok aktif |
| `POST` | `/generate` | Generate PDF proposal |
| `GET` | `/download/:filename` | Download PDF |
| `GET` | `/list` | List semua PDF yang pernah digenerate |
| `POST` | `/preview` | Preview HTML tanpa generate PDF |

---

## Service Type System

Setiap proposal dikaitkan dengan satu modul layanan via field `serviceType`.

| `serviceType` | Modul Aktif | Konten yang Berubah |
|---|---|---|
| `"digital"` *(default)* | Performance Marketing | Executive Summary, KPI (ROAS, CPP, Conversion…), Workflow digital, Scope digital |
| `"creative"` | Creative Production | Executive Summary, KPI (Creative Ratio, Engagement…), Workflow produksi, Scope creative |
| `"bundling"` | Digital + Creative | Semua konten terintegrasi, KPI hybrid (3 digital + 2 creative), Bundling positioning copy di Pricing |

> **Catatan:** Layout, CSS, font, grid, dan urutan halaman **tidak berubah** — hanya konten teks yang disesuaikan per modul.

---

## Endpoints

---

### 1. `GET /health`

Health check untuk memastikan server berjalan.

**Request**
```
GET /health
```

**Response `200 OK`**
```json
{
  "status": "ok",
  "service": "proposal-generator",
  "timestamp": "2026-02-24T04:15:51.099Z"
}
```

---

### 2. `GET /ngrok-url`

Ambil URL ngrok tunnel yang sedang aktif secara programatik.

**Request**
```
GET /ngrok-url
```

**Response `200 OK`**
```json
{
  "success": true,
  "ngrokUrl": "https://35c1-182-10-97-167.ngrok-free.app",
  "generateEndpoint": "https://35c1-182-10-97-167.ngrok-free.app/generate"
}
```

**Response `503 Service Unavailable`** — ngrok tidak berjalan
```json
{
  "success": false,
  "error": "ngrok not running or not accessible"
}
```

---

### 3. `POST /generate`

Menerima data klien, me-render template EJS, dan menghasilkan file PDF (11 halaman).

**Request**
```
POST /generate
Content-Type: application/json
```

**Validation**
| Field | Wajib | Keterangan |
|---|---|---|
| `clientName` | ✅ Yes | Nama klien — muncul di cover page |
| `serviceType` | ❌ No | `"digital"` \| `"creative"` \| `"bundling"` — default: `"digital"` |
| Semua field lain | ❌ No | Opsional — server otomatis mengisi default sesuai modul aktif |

> **Default-fill:** Jika `pricing.plans` dikirim **tanpa `features`**, server otomatis mengisi checklist fitur sesuai `serviceType` dan urutan tier (Basic → Standard → Premium). Demikian pula untuk `approach`, `terms`, `stats`, dan `tagline`.

**Response `200 OK`**
```json
{
  "success": true,
  "pdfPath": "/Users/.../output/Nama_Klien_2026-02-24T04-00-00.pdf",
  "filename": "Nama_Klien_2026-02-24T04-00-00.pdf",
  "downloadUrl": "https://35c1-182-10-97-167.ngrok-free.app/download/Nama_Klien_2026-02-24T04-00-00.pdf"
}
```

> `downloadUrl` otomatis menggunakan ngrok URL jika tunnel aktif, fallback ke `localhost`.

**Response `400 Bad Request`**
```json
{ "success": false, "error": "clientName is required" }
```

**Response `400 Bad Request`** — serviceType tidak valid
```json
{ "success": false, "error": "Invalid serviceType: \"bad\". Must be \"digital\", \"creative\", or \"bundling\"." }
```

**Response `500 Internal Server Error`**
```json
{ "success": false, "error": "Pesan error dari server" }
```

---

### 4. `GET /download/:filename`

Download file PDF yang sudah digenerate.

**Request**
```
GET /download/Nama_Klien_2026-02-24T04-00-00.pdf
```

**Response `200 OK`** — binary PDF (auto-download di browser)

**Response `404 Not Found`**
```json
{ "success": false, "error": "File not found" }
```

---

### 5. `GET /list`

List semua PDF yang sudah digenerate, diurutkan dari terbaru.

**Request**
```
GET /list
```

**Response `200 OK`**
```json
{
  "success": true,
  "count": 17,
  "files": [
    {
      "filename": "Test_Bundling_2026-02-24T04-05-00.pdf",
      "sizeKB": 871,
      "createdAt": "2026-02-24T04:05:00.000Z",
      "downloadUrl": "http://localhost:3000/download/Test_Bundling_2026-02-24T04-05-00.pdf"
    }
  ]
}
```

---

### 6. `POST /preview`

Render HTML template menggunakan data yang sama seperti `/generate`, **tanpa** menghasilkan PDF.  
Berguna untuk verifikasi visual cepat di browser sebelum benar-benar generate PDF.

**Request**
```
POST /preview
Content-Type: application/json
```
Body: sama persis dengan `/generate`.

**Response `200 OK`** — `text/html` — bisa langsung dibuka di browser

**Response `400 Bad Request`**
```json
{ "success": false, "error": "clientName is required" }
```

---

## Request Body — Full Schema
    
> Semua field **opsional** kecuali `clientName`.  
> Nilai default otomatis disesuaikan dengan `serviceType` yang aktif.
> 
> **Important Note**: Sistem menggunakan *Empty Field Fallbacks*. Jika payload dari frontend (seperti Lovable UI) berisi array kosong `[]`, array of empty strings `[""]`, atau string spasi/kosong terpotong `""`, Node backend otomatis membuangnya dan menggunakan `DUMMY_DATA` (module default) yang relevan untuk menghindari UI ter-render kosong.

```json
{
  "clientName": "Nama Klien",
  "serviceType": "digital",

  "tagline": "SUBTITLE KLIEN",

  "stats": {
    "brands": "+50 Brands",
    "conversionRate": "+70% Conversion Rate"
  },

  "executiveSummary": "Override teks Executive Summary. Jika tidak dikirim, otomatis sesuai modul.",

  "keyFindingsIntro": "Override paragraf pembuka Client Context. Jika tidak dikirim, otomatis sesuai modul.",

  "keyFindings": [
    { "icon": "💰", "label": "Revenue",  "desc": "Deskripsi kondisi revenue klien." },
    { "icon": "📢", "label": "Campaign", "desc": "Deskripsi kondisi campaign klien." },
    { "icon": "📊", "label": "Performa", "desc": "Deskripsi kondisi performa klien." },
    { "icon": "🔍", "label": "Evaluasi", "desc": "Deskripsi kondisi evaluasi klien." }
  ],

  "challenges": [
    { "icon": "📣", "title": "IKLAN",    "desc": "Iklan aktif namun performa cenderung stagnan." },
    { "icon": "💵", "title": "BUDGET",   "desc": "Budget meningkat tanpa peningkatan profit sepadan." },
    { "icon": "📋", "title": "DATA",     "desc": "Banyak data tersedia tetapi minim insight actionable." },
    { "icon": "📈", "title": "SCALLING", "desc": "Scaling dilakukan tanpa framework yang jelas." },
    { "icon": "🔎", "title": "EVALUASI", "desc": "Evaluasi performa masih reaktif, bukan sistematis." }
  ],

  "objectives": [
    "Meningkatkan revenue secara berkelanjutan",
    "Menjaga efisiensi biaya iklan",
    "Membangun sistem evaluasi dan scaling yang sehat"
  ],

  "kpis": [
    { "label": "ROAS / Cost Ratio",         "desc": "Mengukur efisiensi iklan.", "type": "digital" },
    { "label": "Cost per Purchase",          "desc": "Memantau biaya per transaksi.", "type": "digital" },
    { "label": "Revenue Growth",             "desc": "Menilai pertumbuhan bisnis.", "type": "digital" },
    { "label": "Conversion Rate",            "desc": "Mengukur kualitas traffic.", "type": "digital" },
    { "label": "Creative Performance Ratio", "desc": "Menilai efektivitas konten.", "type": "creative" }
  ],

  "workflow": {
    "subtitle": "Alur kerja untuk mengoptimalkan campaign bisnis anda",
    "steps": [
      { "num": 1, "label": "Onboarding dan audit awal",   "desc": "Pengumpulan data dan pemahaman kondisi brand." },
      { "num": 2, "label": "Strategy alignment",           "desc": "Penentuan arah strategi dan prioritas." },
      { "num": 3, "label": "Implementasi dan testing",     "desc": "Implementasi campaign dan creative testing." },
      { "num": 4, "label": "Evaluasi rutin",               "desc": "Evaluasi dan penyesuaian berdasarkan performa." },
      { "num": 5, "label": "Optimization dan scaling",     "desc": "Insight dan rekomendasi pengembangan." }
    ]
  },

  "approach": {
    "subtitle": "Cara kami sederhana: jelas arahnya, rapi prosesnya, dan bisa diukur hasilnya.",
    "points": [
      "Pendekatan DIG",
      "Fokus pada pertumbuhan bisnis",
      "Proses yang konsisten",
      "Berperan sebagai partner strategis, bukan sekadar eksekutor"
    ],
    "footer": "Kami percaya bahwa digital marketing yang efektif dibangun dari strategi yang tepat, eksekusi yang disiplin, dan evaluasi yang konsisten."
  },

  "scopeOfWork": {
    "categories": [
      {
        "title": "STRATEGY & ANALYSIS",
        "group": "shared",
        "items": [
          { "text": "Audit performa akun dan data historis",     "tag": "INCLUDED" },
          { "text": "Identifikasi produk dan funnel prioritas",  "tag": "INCLUDED" },
          { "text": "Penyusunan strategi berbasis data",         "tag": "INCLUDED" },
          { "text": "Advanced funnel & SKU expansion analysis",  "tag": "PHASE 2" }
        ]
      },
      {
        "title": "CAMPAIGN EXECUTION",
        "group": "digital-only",
        "items": [
          { "text": "Setup dan optimasi campaign",              "tag": "INCLUDED" },
          { "text": "Budget dan bid management",                "tag": "INCLUDED" },
          { "text": "Audience dan placement optimization",      "tag": "INCLUDED" },
          { "text": "Scaling agresif multi-campaign",           "tag": "PHASE 2" }
        ]
      },
      {
        "title": "CREATIVE & MESSAGING",
        "group": "digital-only",
        "items": [
          { "text": "Penyusunan creative brief",            "tag": "INCLUDED" },
          { "text": "Testing dan iterasi creative",          "tag": "INCLUDED" },
          { "text": "Analisis performa creative",            "tag": "INCLUDED" },
          { "text": "Eksplorasi format creative lanjutan",   "tag": "OPTIONAL" }
        ]
      },
      {
        "title": "MONITORING & REPORTING",
        "group": "shared",
        "items": [
          { "text": "Monitoring performa harian",                    "tag": "INCLUDED" },
          { "text": "Insight mingguan",                              "tag": "INCLUDED" },
          { "text": "Evaluasi dan penyesuaian strategi bulanan",     "tag": "INCLUDED" },
          { "text": "Dashboard lanjutan & automation reporting",     "tag": "OPTIONAL" }
        ]
      }
    ]
  },

  "pricing": {
    "plans": [
      {
        "name": "BASIC PLAN",
        "price": "Rp 5.000.000",
        "commitment": "Komitmen 3 bulan, cocok untuk permulaan.",
        "features": [
          { "text": "Setup campaign awal",  "included": true },
          { "text": "Basic optimization",   "included": true },
          { "text": "Monthly reporting",    "included": true },
          { "text": "Email support",        "included": true },
          { "text": "1 bulan maintenance",  "included": true }
        ]
      },
      {
        "name": "STANDARD PLAN",
        "price": "Rp 10.000.000",
        "commitment": "Komitmen 6 bulan untuk pertumbuhan yang konsisten.",
        "features": [
          { "text": "Everything in Basic",      "included": true },
          { "text": "Multi-platform campaign",  "included": true },
          { "text": "Weekly reporting",         "included": true },
          { "text": "Priority support",         "included": true },
          { "text": "Creative consultation",    "included": true },
          { "text": "3 bulan maintenance",      "included": true }
        ]
      },
      {
        "name": "PREMIUM PLAN",
        "price": "Rp 20.000.000",
        "commitment": "Komitmen 12 bulan, kemitraan strategis jangka panjang.",
        "features": [
          { "text": "Everything in Standard",       "included": true },
          { "text": "Full campaign management",     "included": true },
          { "text": "Daily monitoring",             "included": true },
          { "text": "Dedicated account manager",    "included": true },
          { "text": "Advanced analytics",           "included": true },
          { "text": "6 bulan priority support",     "included": true }
        ]
      }
    ]
  },

  "_note_pricing_minimal": "Field 'features' OPSIONAL — jika tidak dikirim, server otomatis mengisi dari default sesuai serviceType & urutan tier. Lovable cukup kirim name + price + commitment."

  "terms": {
    "digivise": {
      "title": "Tanggung Jawab Digivise:",
      "items": [
        "Penyusunan strategi & eksekusi",
        "Monitoring dan optimasi performa",
        "Pelaporan dan insight"
      ]
    },
    "client": {
      "title": "Tanggung Jawab Klien:",
      "items": [
        "Penyediaan akses akun & data",
        "Approval materi tepat waktu",
        "Komunikasi dan kolaborasi aktif"
      ]
    }
  }
}
```

---

## Field Reference

### Capacity Guards (layout protection)

| Slide | Field | Max Item | Keterangan |
|---|---|---|---|
| Page 3 — Key Findings | `keyFindings[]` | **4** | Lebih dari 4 akan dipotong otomatis |
| Page 4 — Challenges | `challenges[]` | **5** | 4 di grid 2×2, ke-5 terpusat di bawah |
| Page 5 — KPI | `kpis[]` | **5** | Lebih dari 5 akan dipotong otomatis |
| Page 6 — Workflow | `workflow.steps[]` | **5** | Lebih dari 5 akan dipotong otomatis |
| Page 8 — Scope | `scopeOfWork.categories[]` | **4** | Sesuai 4 blok layout |

---

### `keyFindings[]`
| Field | Tipe | Keterangan |
|---|---|---|
| `icon` | string (emoji) | Ikon visual, misal `"💰"` |
| `label` | string | Judul singkat, misal `"Revenue"` |
| `desc` | string | Deskripsi kondisi klien |

Max **4 item**. Default per modul jika tidak dikirim.

---

### `challenges[]`
| Field | Tipe | Keterangan |
|---|---|---|
| `icon` | string (emoji) | Ikon kartu |
| `title` | string | Judul challenge (UPPERCASE) |
| `desc` | string | Penjelasan singkat |

Rekomendasi: **5 item** — 4 di grid 2×2, ke-5 terpusat di bawah.

---

### `kpis[]`
| Field | Tipe | Keterangan |
|---|---|---|
| `label` | string | Nama KPI, misal `"ROAS / Cost Ratio"` |
| `desc` | string | Penjelasan singkat KPI |
| `type` | `"digital"` \| `"creative"` | *(Opsional)* — digunakan untuk filter hybrid saat `serviceType: "bundling"` |

Max **5 item**. Default otomatis per modul jika tidak dikirim.

---

### `workflow.steps[]`
| Field | Tipe | Keterangan |
|---|---|---|
| `num` | number | Nomor langkah (1–5) |
| `label` | string | Nama langkah |
| `desc` | string | Deskripsi langkah |

Harus tepat **5 step** agar layout zigzag tidak rusak.

---

### `scopeOfWork.categories[].group`
| Nilai | Tampil saat |
|---|---|
| `"shared"` *(default)* | Selalu tampil — semua `serviceType` |
| `"digital-only"` | Hanya tampil saat `serviceType: "digital"` atau `"bundling"` |
| `"creative-only"` | Hanya tampil saat `serviceType: "creative"` atau `"bundling"` |

> Field `group` **opsional**. Jika tidak ada, semua kategori selalu ditampilkan.

---

### `scopeOfWork.categories[].items[].tag`
| Tag | Tampilan |
|---|---|
| `"INCLUDED"` | Badge ungu — termasuk scope awal |
| `"PHASE 2"` | Badge orange — direkomendasikan tahap lanjutan |
| `"OPTIONAL"` | Badge abu-abu — dapat ditambahkan sesuai kebutuhan |

---

### `pricing.plans[].features[]`
| Field | Tipe | Keterangan |
|---|---|---|
| `text` | string | Nama fitur |
| `included` | boolean | `true` = tampil dengan checkmark ✔, `false` = tidak ditampilkan |

---

### `pricing.plans[].commitment`
String ringkasan komitmen yang muncul di bagian bawah setiap pricing card.  
Contoh: `"Komitmen 6 bulan untuk pertumbuhan yang konsisten."`

---

## Contoh Penggunaan

### A. Digital-only (minimal)
```json
{
  "clientName": "Brand XYZ",
  "serviceType": "digital",
  "tagline": "E-COMMERCE FASHION",
  "keyFindings": [
    { "icon": "📉", "label": "Revenue", "desc": "Revenue stagnan meski budget iklan naik 30%." },
    { "icon": "🎯", "label": "Targeting", "desc": "Targeting belum spesifik, CPM tinggi." }
  ]
}
```

### B. Creative-only (minimal)
```json
{
  "clientName": "Studio Kreatif ABC",
  "serviceType": "creative",
  "tagline": "CREATIVE AGENCY",
  "keyFindings": [
    { "icon": "🎨", "label": "Branding", "desc": "Identitas visual belum konsisten di semua platform." },
    { "icon": "📸", "label": "Konten", "desc": "Output konten tidak cukup untuk memenuhi kebutuhan posting." }
  ]
}
```

### C. Bundling (minimal)
```json
{
  "clientName": "Toko Online DEF",
  "serviceType": "bundling",
  "tagline": "E-COMMERCE LIFESTYLE",
  "pricing": {
    "plans": [
      {
        "name": "BUNDLING STARTER",
        "price": "Rp 15.000.000",
        "commitment": "Paket digital + creative, komitmen 3 bulan.",
        "features": [
          { "text": "Campaign management", "included": true },
          { "text": "Produksi konten bulanan", "included": true },
          { "text": "Monthly reporting", "included": true }
        ]
      }
    ]
  }
}
```

### D. Bundling — Lovable minimal (tanpa features, server auto-fill) ✨
```json
{
  "clientName": "Menliving",
  "serviceType": "bundling",
  "pricing": {
    "plans": [
      { "name": "BASIC PLAN",    "price": "Rp 6.000.000",  "commitment": "Komitmen 3 Bulan" },
      { "name": "STANDARD PLAN", "price": "Rp 8.000.000",  "commitment": "Komitmen 6 Bulan" },
      { "name": "PREMIUM PLAN",  "price": "Rp 10.000.000", "commitment": "Komitmen 1 Tahun" }
    ]
  }
}
```
> `features` tidak perlu dikirim — server otomatis mengisi checklist bundling default yang persis sama dengan output `Test_Bundling`:
> - **Basic:** Setup campaign awal, Basic optimization, Monthly reporting, Email support, 1 bulan maintenance  
> - **Standard:** Everything in Basic, Multi-platform campaign, Weekly reporting, Priority support, Creative consultation, 3 bulan maintenance  
> - **Premium:** Everything in Standard, Full campaign management, Daily monitoring, Dedicated account manager, Advanced analytics, 6 bulan priority support
>
> **Executive Summary** bundling otomatis: *"Digivise hadir sebagai integrated growth partner..."* dengan badges PERFORMANCE MARKETING, CREATIVE PRODUCTION, INTEGRATED STRATEGY, DATA-DRIVEN, GROWTH PARTNER.
>
> **Terms & Expectations** bundling otomatis: Digivise (3 item) + Klien (4 item, termasuk *"Feedback & approval aset kreatif sesuai jadwal yang disepakati"*).

---

## Cara Pakai dari Lovable

### Quick Start
```bash
# 1. Jalankan server + ngrok sekaligus
npm run tunnel

# Atau manual:
node server.js          # Terminal 1
ngrok http 3000         # Terminal 2
```

### Ambil URL ngrok aktif
```bash
curl http://localhost:3000/ngrok-url
```

### Generate PDF
```bash
curl -X POST https://347e-182-10-97-167.ngrok-free.app/generate \
  -H "Content-Type: application/json" \
  -d '{"clientName":"Klien Baru","serviceType":"digital"}'
```

### Preview di browser (tanpa generate PDF)
```bash
curl -X POST http://localhost:3000/preview \
  -H "Content-Type: application/json" \
  -d '{"clientName":"Klien Preview","serviceType":"creative"}' \
  > preview.html && open preview.html
```

### List semua PDF yang ada
```bash
curl http://localhost:3000/list
```

---

> **🟢 Endpoint Aktif (2026-02-25):**  
> `https://c6e1-182-10-97-167.ngrok-free.app/generate`
