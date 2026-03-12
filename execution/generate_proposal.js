/**
 * generate_proposal.js
 *
 * Renders the EJS proposal template and generates a PDF using Puppeteer.
 * Can be run standalone (with dummy data) or called programmatically from server.js.
 *
 * Usage:
 *   node execution/generate_proposal.js               — uses dummy data
 *   require('./execution/generate_proposal')(data)     — programmatic
 *
 * serviceType field:
 *   "digital"  — Performance Marketing only
 *   "creative" — Creative Production only
 *   "bundling" — Both modules active (default if omitted)
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const puppeteer = require('puppeteer');
const ejs = require('ejs');
const fs = require('fs');
const path = require('path');

const CM = require('./content_modules');

// ==================== DUMMY DATA (used when run standalone) ====================
const DUMMY_DATA = {
  serviceType: 'digital',  // 'digital' | 'creative' | 'bundling'
  clientName: 'Digivise Education',
  tagline: 'DIGIVISE EDUCATION',
  stats: {
    brands: '+50 Brands',
    conversionRate: '+70% Conversion Rate'
  },
  executiveSummary:
    'Digivise hadir sebagai growth partner yang membantu brand mengambil keputusan berbasis data, ' +
    'membangun sistem evaluasi yang rapi, serta mendorong pertumbuhan yang berkelanjutan melalui performance marketing.',
  keyFindingsIntro:
    'Berdasarkan diskusi dan peninjauan awal bersama tim klien, kami mencatat beberapa kondisi utama ' +
    'yang saat ini memengaruhi performa bisnis dan aktivitas pemasaran.',
  keyFindings: [
    { icon: '💰', label: 'Revenue', desc: '[Deskripsi kondisi revenue klien]' },
    { icon: '📢', label: 'Campaign', desc: '[Deskripsi kondisi campaign klien]' },
    { icon: '📊', label: 'Performa', desc: '[Deskripsi kondisi performa klien]' },
    { icon: '🔍', label: 'Evaluasi', desc: '[Deskripsi kondisi evaluasi klien]' }
  ],
  challenges: [
    { icon: '📣', title: 'IKLAN', desc: 'Iklan aktif namun performa cenderung stagnan' },
    { icon: '💵', title: 'BUDGET', desc: 'Budget meningkat tanpa peningkatan profit sepadan' },
    { icon: '📋', title: 'DATA', desc: 'Banyak data tersedia tetapi minim insight actionable' },
    { icon: '📈', title: 'SCALLING', desc: 'Scaling dilakukan tanpa framework yang jelas' },
    { icon: '🔎', title: 'EVALUASI', desc: 'Evaluasi performa masih reaktif, bukan sistematis' }
  ],
  objectives: [
    'Meningkatkan revenue secara berkelanjutan',
    'Menjaga efisiensi biaya iklan',
    'Membangun sistem evaluasi dan scaling yang sehat'
  ],
  kpis: [
    { label: 'ROAS / Cost Ratio', desc: 'Mengukur efisiensi iklan dan dampaknya terhadap revenue.' },
    { label: 'Cost per Purchase', desc: 'Memantau biaya yang dikeluarkan untuk setiap transaksi.' },
    { label: 'Revenue Growth', desc: 'Menilai pertumbuhan bisnis secara keseluruhan.' },
    { label: 'Conversion Rate', desc: 'Mengukur kualitas traffic dan performa funnel.' },
    { label: 'Creative Performance Ratio', desc: 'Menilai efektivitas konten dan materi iklan.' }
  ],

  // ── Page 6: Workflow ──────────────────────────────────────────────────────
  workflow: {
    subtitle: 'Alur kerja untuk mengoptimalkan campaign bisnis anda',
    steps: [
      { num: 1, label: 'Onboarding dan audit awal', desc: 'Pengumpulan data dan pemahaman kondisi brand' },
      { num: 2, label: 'Strategy alignment', desc: 'Penentuan arah strategi dan prioritas' },
      { num: 3, label: 'Implementasi dan testing', desc: 'Implementasi campaign dan creative testing' },
      { num: 4, label: 'Evaluasi rutin', desc: 'Evaluasi dan penyesuaian berdasarkan performa' },
      { num: 5, label: 'Optimization dan scaling', desc: 'Insight dan rekomendasi pengembangan' }
    ]
  },

  // ── Page 7: Approach ──────────────────────────────────────────────────────
  approach: {
    subtitle: 'Cara kami sederhana: jelas arahnya, rapi prosesnya, dan bisa diukur hasilnya.',
    points: [
      'Pendekatan DIG',
      'Fokus pada pertumbuhan bisnis',
      'Proses yang konsisten',
      'Berperan sebagai partner strategis, bukan sekadar eksekutor'
    ],
    footer: 'Kami percaya bahwa digital marketing yang efektif dibangun dari strategi yang tepat, eksekusi yang disiplin, dan evaluasi yang konsisten.'
  },

  // ── Page 8: Scope of Work ────────────────────────────────────────────────
  scopeOfWork: {
    categories: [
      {
        title: 'STRATEGY & ANALYSIS', items: [
          { text: 'Audit performa akun dan data historis', tag: 'INCLUDED' },
          { text: 'Identifikasi produk dan funnel prioritas', tag: 'INCLUDED' },
          { text: 'Penyusunan strategi berbasis data', tag: 'INCLUDED' },
          { text: 'Advanced funnel & SKU expansion analysis', tag: 'PHASE 2' }
        ]
      },
      {
        title: 'CAMPAIGN EXECUTION', items: [
          { text: 'Setup dan optimasi campaign', tag: 'INCLUDED' },
          { text: 'Budget dan bid management', tag: 'INCLUDED' },
          { text: 'Audience dan placement optimization', tag: 'INCLUDED' },
          { text: 'Scaling agresif multi-campaign', tag: 'PHASE 2' }
        ]
      },
      {
        title: 'CREATIVE & MESSAGING', items: [
          { text: 'Penyusunan creative brief', tag: 'INCLUDED' },
          { text: 'Testing dan iterasi creative', tag: 'INCLUDED' },
          { text: 'Analisis performa creative', tag: 'INCLUDED' },
          { text: 'Eksplorasi format creative lanjutan & eksperimen besar', tag: 'OPTIONAL' }
        ]
      },
      {
        title: 'MONITORING & REPORTING', items: [
          { text: 'Monitoring performa harian', tag: 'INCLUDED' },
          { text: 'Insight mingguan', tag: 'INCLUDED' },
          { text: 'Evaluasi dan penyesuaian strategi bulanan', tag: 'INCLUDED' },
          { text: 'Dashboard lanjutan & automation reporting', tag: 'OPTIONAL' }
        ]
      }
    ]
  },

  // ── Page 9: Pricing & Commitment ─────────────────────────────────────────
  pricing: {
    plans: [
      {
        name: 'BASIC PLAN',
        price: '[Harga Basic Plan]',
        commitment: 'Komitmen 3 bulan, cocok untuk permulaan.',
        features: [
          { text: 'Setup campaign awal', included: true },
          { text: 'Basic optimization', included: true },
          { text: 'Monthly reporting', included: true },
          { text: 'Email support', included: true },
          { text: '1 bulan maintenance', included: true }
        ]
      },
      {
        name: 'STANDARD PLAN',
        price: '[Harga Standard Plan]',
        commitment: 'Komitmen 6 bulan untuk pertumbuhan yang konsisten.',
        features: [
          { text: 'Everything in Basic', included: true },
          { text: 'Multi-platform campaign', included: true },
          { text: 'Weekly reporting', included: true },
          { text: 'Priority support', included: true },
          { text: 'Creative consultation', included: true },
          { text: '3 bulan maintenance', included: true }
        ]
      },
      {
        name: 'PREMIUM PLAN',
        price: '[Harga Premium Plan]',
        commitment: 'Komitmen 12 bulan, kemitraan strategis jangka panjang.',
        features: [
          { text: 'Everything in Standard', included: true },
          { text: 'Full campaign management', included: true },
          { text: 'Daily monitoring', included: true },
          { text: 'Dedicated account manager', included: true },
          { text: 'Advanced analytics', included: true },
          { text: '6 bulan priority support', included: true }
        ]
      }
    ]
  },

  // ── Page 10: Terms & Expectations ─────────────────────────────────────────
  terms: {
    digivise: {
      title: 'Tanggung Jawab Digivise:',
      items: ['Penyusunan strategi & eksekusi', 'Monitoring dan optimasi performa', 'Pelaporan dan insight']
    },
    client: {
      title: 'Tanggung Jawab Klien:',
      items: ['Penyediaan akses akun & data', 'Approval materi tepat waktu', 'Komunikasi dan kolaborasi aktif']
    }
  }

  // ── Page 11: Thank You ───────────────────────────────────────────────────────
  // Static page — phone: +62 877-2277-7702, website: digiviseeducation.com,
  // location: Arcamanik, Kota Bandung. No dynamic data needed.
};

// ==================== DEFAULT PLAN FEATURES PER MODULE ====================
/**
 * Default features per pricing plan tier, per serviceType.
 * Used when Lovable sends a plan with price but no features array.
 */
const DEFAULT_PLAN_FEATURES = {
  digital: [
    {
      commitment: 'Komitmen 3 bulan, fleksibel untuk permulaan.',
      features: [
        { text: 'Setup campaign awal', included: true },
        { text: 'Basic optimization', included: true },
        { text: 'Monthly reporting', included: true },
        { text: 'Email support', included: true },
        { text: '1 bulan maintenance', included: true },
      ],
    },
    {
      commitment: 'Komitmen 6 bulan untuk pertumbuhan yang konsisten.',
      features: [
        { text: 'Everything in Basic', included: true },
        { text: 'Multi-platform campaign', included: true },
        { text: 'Weekly reporting', included: true },
        { text: 'Priority support', included: true },
        { text: 'Creative consultation', included: true },
        { text: '3 bulan maintenance', included: true },
      ],
    },
    {
      commitment: 'Komitmen 12 bulan, kemitraan strategis jangka panjang.',
      features: [
        { text: 'Everything in Standard', included: true },
        { text: 'Full campaign management', included: true },
        { text: 'Daily monitoring', included: true },
        { text: 'Dedicated account manager', included: true },
        { text: 'Advanced analytics', included: true },
        { text: '6 bulan priority support', included: true },
      ],
    },
  ],
  creative: [
    {
      commitment: 'Komitmen 3 bulan, fleksibel untuk permulaan.',
      features: [
        { text: 'Creative brief & konsep visual', included: true },
        { text: 'Produksi foto & desain bulanan', included: true },
        { text: 'Copywriting & caption', included: true },
        { text: '1 revisi per aset', included: true },
        { text: 'Monthly review', included: true },
      ],
    },
    {
      commitment: 'Komitmen 6 bulan untuk konsistensi brand.',
      features: [
        { text: 'Everything in Basic', included: true },
        { text: 'Produksi video pendek', included: true },
        { text: 'Brand guideline development', included: true },
        { text: 'Unlimited revisi', included: true },
        { text: 'Weekly content calendar', included: true },
        { text: '3 bulan maintenance', included: true },
      ],
    },
    {
      commitment: 'Komitmen 12 bulan, partner kreatif jangka panjang.',
      features: [
        { text: 'Everything in Standard', included: true },
        { text: 'Dedicated creative team', included: true },
        { text: 'Motion graphic & animasi', included: true },
        { text: 'Brand audit & refresh', included: true },
        { text: 'Content performance tracking', included: true },
        { text: '6 bulan priority support', included: true },
      ],
    },
  ],
  bundling: [
    {
      commitment: 'Komitmen 3 bulan, cocok untuk permulaan.',
      features: [
        { text: 'Setup campaign awal', included: true },
        { text: 'Basic optimization', included: true },
        { text: 'Monthly reporting', included: true },
        { text: 'Email support', included: true },
        { text: '1 bulan maintenance', included: true },
      ],
    },
    {
      commitment: 'Komitmen 6 bulan untuk pertumbuhan yang konsisten.',
      features: [
        { text: 'Everything in Basic', included: true },
        { text: 'Multi-platform campaign', included: true },
        { text: 'Weekly reporting', included: true },
        { text: 'Priority support', included: true },
        { text: 'Creative consultation', included: true },
        { text: '3 bulan maintenance', included: true },
      ],
    },
    {
      commitment: 'Komitmen 12 bulan, kemitraan strategis jangka panjang.',
      features: [
        { text: 'Everything in Standard', included: true },
        { text: 'Full campaign management', included: true },
        { text: 'Daily monitoring', included: true },
        { text: 'Dedicated account manager', included: true },
        { text: 'Advanced analytics', included: true },
        { text: '6 bulan priority support', included: true },
      ],
    },
  ],
};

// ==================== CONTENT RESOLVERS ====================

/**
 * Check if a string has real content (not empty/whitespace).
 */
function hasText(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * Check if an array has at least one item with real text content.
 * Used to detect Lovable's empty placeholder arrays.
 */
function hasContentArray(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return false;
  return arr.some(item => {
    if (typeof item === 'string') return item.trim().length > 0;
    if (item && typeof item === 'object') {
      return hasText(item.text) || hasText(item.label) || hasText(item.desc);
    }
    return false;
  });
}

/**
 * Normalize a single feature item to { text, included } format.
 * Accepts: string, { text, included }, or { text } (included=true by default).
 */
function normalizeFeature(f) {
  if (typeof f === 'string') return { text: f, included: true };
  return { text: f.text || '', included: f.included !== false };
}

/**
 * Resolve pricing plans.
 * If Lovable sends plans without features, fill from DEFAULT_PLAN_FEATURES per tier.
 * If no plans sent at all, use full DUMMY_DATA defaults.
 */
function resolvePricing(incomingPricing, serviceType) {
  const tierKey = (serviceType === 'bundling') ? 'bundling'
    : (serviceType === 'creative') ? 'creative' : 'digital';
  const tierDefaults = DEFAULT_PLAN_FEATURES[tierKey];

  // Normalize: accept flat array OR {plans:[]} object OR null
  let plansList = null;
  if (Array.isArray(incomingPricing)) {
    plansList = incomingPricing;
  } else if (incomingPricing && Array.isArray(incomingPricing.plans)) {
    plansList = incomingPricing.plans;
  }

  // No pricing sent at all → use DUMMY_DATA pricing (already has features)
  if (!plansList || plansList.length === 0) {
    return DUMMY_DATA.pricing;
  }

  // Pricing sent → normalize each plan, fill gaps from tier defaults
  const plans = plansList.map((plan, i) => {
    const def = tierDefaults[i] || tierDefaults[tierDefaults.length - 1];

    // Normalize price: handle integer, numeric-only string, or pre-formatted string
    let price = plan.price;
    if (typeof price === 'number') {
      price = `Rp ${price.toLocaleString('id-ID')}`;
    } else if (typeof price === 'string' && /^\d+$/.test(price.trim())) {
      price = `Rp ${parseInt(price, 10).toLocaleString('id-ID')}`;
    }
    price = (price && typeof price === 'string' && price.trim()) || '[Harga belum ditentukan]';

    // Normalize features:
    // Lovable may send [{ text: "", included: true }] as placeholder → treat as empty
    const featuresRaw = plan.features;
    const hasValidFeatures = Array.isArray(featuresRaw) &&
      featuresRaw.some(f => hasText(typeof f === 'string' ? f : f.text));

    let features;
    if (hasValidFeatures) {
      features = featuresRaw.map(normalizeFeature).filter(f => f.text.trim());
    } else {
      // Features absent or all-empty → fill from module defaults
      features = def.features;
    }

    return {
      name: plan.name || `PLAN ${i + 1}`,
      price,
      commitment: (plan.commitment && plan.commitment.trim()) || def.commitment || '',
      features,
    };
  });

  return { plans };
}

/**
 * Resolve approach section.
 * Fills missing subtitle, points, and footer with defaults.
 */
function resolveApproach(incomingApproach) {
  const def = DUMMY_DATA.approach;
  if (!incomingApproach) return def;
  // Lovable may send approach with empty strings and empty arrays as placeholders
  const validPoints = Array.isArray(incomingApproach.points)
    ? incomingApproach.points.filter(p => hasText(p))
    : [];
  return {
    subtitle: (hasText(incomingApproach.subtitle)) ? incomingApproach.subtitle : def.subtitle,
    points: validPoints.length > 0 ? validPoints : def.points,
    footer: (hasText(incomingApproach.footer)) ? incomingApproach.footer : def.footer,
  };
}

/**
 * Resolve terms section.
 * Fills missing digivise/client items with defaults.
 * Also merges termsExtraItems into client.items.
 */
function resolveTerms(incomingTerms, termsExtraItems) {
  const def = DUMMY_DATA.terms;
  const digivise = (incomingTerms && incomingTerms.digivise)
    ? {
      title: incomingTerms.digivise.title || def.digivise.title,
      items: (incomingTerms.digivise.items && incomingTerms.digivise.items.length > 0)
        ? incomingTerms.digivise.items
        : def.digivise.items,
    }
    : def.digivise;

  const clientItems = (incomingTerms && incomingTerms.client && incomingTerms.client.items && incomingTerms.client.items.length > 0)
    ? incomingTerms.client.items
    : def.client.items;

  const client = {
    title: (incomingTerms && incomingTerms.client && incomingTerms.client.title)
      ? incomingTerms.client.title
      : def.client.title,
    items: [...clientItems, ...(termsExtraItems || [])],
  };

  return { digivise, client };
}

// ==================== MAIN GENERATOR ====================
async function generateProposal(data = {}) {
  // Merge incoming data with DUMMY_DATA defaults
  const payload = Object.assign({}, DUMMY_DATA, data);

  // ── 1. Resolve service modules ───────────────────────────────────────────
  const serviceType = (payload.serviceType || 'digital').toLowerCase();
  const isDigital = serviceType === 'digital' || serviceType === 'bundling';
  const isCreative = serviceType === 'creative' || serviceType === 'bundling';

  const modules = {
    digital: isDigital,
    creative: isCreative,
  };

  // ── 2. Validation ────────────────────────────────────────────────────────
  if (!modules.digital && !modules.creative) {
    throw new Error(
      `Invalid serviceType: "${payload.serviceType}". ` +
      'Must be "digital", "creative", or "bundling".'
    );
  }

  console.log(`[generate_proposal] Service type: ${serviceType} | modules:`, modules);

  // ── 3. Resolve content per slide ─────────────────────────────────────────
  //    Priority: caller-supplied data > module defaults
  //    Layout, CSS, and HTML structure are NEVER touched here.

  // Executive Summary text (Page 2)
  const resolvedExecutiveSummary =
    (payload.executiveSummary && payload.executiveSummary !== DUMMY_DATA.executiveSummary)
      ? payload.executiveSummary
      : CM.getExecutiveSummary(modules);

  // Executive badges (Page 2)
  const resolvedExecBadges = CM.getExecBadges(modules);

  // Key Findings intro text (Page 3)
  const resolvedKeyFindingsIntro =
    (payload.keyFindingsIntro && payload.keyFindingsIntro !== DUMMY_DATA.keyFindingsIntro)
      ? payload.keyFindingsIntro
      : CM.getKeyFindingsIntro(modules);

  // Key Findings items — max 4 to protect layout (Page 3)
  // Only use Lovable's data if at least one item has real desc content
  const resolvedKeyFindings = (
    payload.keyFindings && payload.keyFindings.length > 0 &&
    payload.keyFindings.some(f => hasText(f.desc))
  )
    ? payload.keyFindings.slice(0, 4)
    : CM.getKeyFindings(modules);

  // Challenges — max 5 to protect layout (Page 4)
  // Only use Lovable's data if at least one item has real desc content
  const resolvedChallenges = (
    payload.challenges && payload.challenges.length > 0 &&
    payload.challenges.some(c => hasText(c.desc))
  )
    ? payload.challenges.slice(0, 5)
    : DUMMY_DATA.challenges.slice(0, 5);

  // Objectives — filter out empty strings, fallback if all empty (Page 5)
  const validObjectives = (payload.objectives || []).filter(o => hasText(o));
  const resolvedObjectives = validObjectives.length > 0 ? validObjectives : DUMMY_DATA.objectives;

  // KPIs — filtered by module, max 5 (Page 5)
  const resolvedKPIs =
    CM.getKPIs(modules, payload.kpis && payload.kpis.length > 0 ? payload.kpis : null);

  // KPI subtitle label (Page 5)
  const resolvedKPISubtitle = CM.getKPISubtitle(modules);

  // Workflow — steps capped at 5 (Page 6)
  const resolvedWorkflow = CM.getWorkflow(
    modules,
    (payload.workflow && payload.workflow.steps && payload.workflow.steps.length > 0 &&
      JSON.stringify(payload.workflow) !== JSON.stringify(DUMMY_DATA.workflow))
      ? payload.workflow
      : null
  );

  // Workflow label (Page 6 sub-row)
  const resolvedWorkflowLabel = CM.getWorkflowLabel(modules);

  // Scope of Work — filtered by module group (Page 8)
  // Detect if Lovable sent empty placeholder items (text: "") and fallback to defaults
  const incomingScope = payload.scopeOfWork;
  const scopeHasContent = incomingScope &&
    incomingScope.categories && incomingScope.categories.length > 0 &&
    incomingScope.categories.some(cat =>
      cat.items && cat.items.some(item => hasText(item.text))
    );
  const resolvedScopeCategories = CM.getScopeCategories(
    modules,
    scopeHasContent ? incomingScope : null
  );

  // Scope subtitle (Page 8)
  const resolvedScopeSubtitle = CM.getScopeSubtitle(modules);

  // Pricing bundling copy (Page 9)
  const resolvedBundlingCopy = CM.getBundlingPositioningCopy(modules);

  // Terms extra items (Page 10)
  const resolvedTermsExtraItems = CM.getTermsExtraItems(modules);

  // Pricing — fill missing features/commitment per plan (Page 9)
  const resolvedPricing = resolvePricing(payload.pricing, serviceType);

  // Approach — fill missing subtitle/points/footer (Page 7)
  const resolvedApproach = resolveApproach(payload.approach);

  // Terms — fill missing digivise/client items + merge module extras (Page 10)
  const resolvedTerms = resolveTerms(payload.terms, resolvedTermsExtraItems);

  // Stats — handle empty strings from Lovable (Page 2)
  const resolvedStats = {
    brands: (payload.stats && hasText(payload.stats.brands)) ? payload.stats.brands : '+50 Brands',
    conversionRate: (payload.stats && hasText(payload.stats.conversionRate)) ? payload.stats.conversionRate : '+70% Conversion Rate',
  };

  // Tagline — handle empty string from Lovable (Page 1)
  const resolvedTagline = (hasText(payload.tagline)) ? payload.tagline : 'DIGIVISE EDUCATION';

  // ── 4. Build final EJS payload ───────────────────────────────────────────
  const ejsPayload = Object.assign({}, payload, {
    // Module flags (available in template as top-level vars)
    modules,
    serviceType,
    isDigital,
    isCreative,

    // Resolved content
    executiveSummary: resolvedExecutiveSummary,
    execBadges: resolvedExecBadges,
    keyFindingsIntro: resolvedKeyFindingsIntro,
    keyFindings: resolvedKeyFindings,
    challenges: resolvedChallenges,
    objectives: resolvedObjectives,
    kpis: resolvedKPIs,
    kpiSubtitle: resolvedKPISubtitle,
    workflow: resolvedWorkflow,
    workflowLabel: resolvedWorkflowLabel,
    resolvedScopeCategories,
    resolvedScopeSubtitle,
    bundlingCopy: resolvedBundlingCopy,
    // Fully resolved fields (no inline fallbacks needed in template)
    pricing: resolvedPricing,
    approach: resolvedApproach,
    terms: resolvedTerms,
    stats: resolvedStats,
    tagline: resolvedTagline,
  });

  // Ensure output directory exists
  const outputDir = path.join(__dirname, '..', process.env.OUTPUT_DIR || 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });


  // Resolve template path
  const templatePath = path.join(__dirname, '../templates/proposal_template.ejs');
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found: ${templatePath}`);
  }

  console.log(`[generate_proposal] Rendering template for: ${payload.clientName}`);

  // Render EJS → HTML
  const html = await ejs.renderFile(templatePath, ejsPayload, { async: true });

  // Build output PDF path
  const safeName = (payload.clientName || 'proposal').replace(/[^a-zA-Z0-9_-]/g, '_');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `${safeName}_${timestamp}.pdf`;
  const pdfPath = path.join(outputDir, filename);

  console.log(`[generate_proposal] Launching Puppeteer...`);

  // Launch Puppeteer and generate PDF
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' }
    });

    console.log(`[generate_proposal] ✅ PDF saved: ${pdfPath}`);
    return { success: true, pdfPath, filename };

  } finally {
    await browser.close();
  }
}

// ==================== STANDALONE RUN ====================
if (require.main === module) {
  generateProposal(DUMMY_DATA)
    .then(result => {
      console.log('\n✅ Done!');
      console.log(`📄 PDF: ${result.pdfPath}`);
    })
    .catch(err => {
      console.error('\n❌ Error:', err.message);
      process.exit(1);
    });
}

module.exports = generateProposal;
module.exports.__dummyData = DUMMY_DATA;
module.exports.__resolvePricing = resolvePricing;
module.exports.__resolveApproach = resolveApproach;
module.exports.__resolveTerms = resolveTerms;

