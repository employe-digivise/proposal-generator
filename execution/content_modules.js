/**
 * content_modules.js
 *
 * Centralized default content library for each service module.
 * Used by generate_proposal.js to resolve the correct default content
 * based on the active modules object: { digital: bool, creative: bool }.
 *
 * Rules:
 *  - Digital-only  → modules.digital=true,  modules.creative=false
 *  - Creative-only → modules.digital=false, modules.creative=true
 *  - Bundling      → modules.digital=true,  modules.creative=true
 *
 * IMPORTANT: Do NOT import CSS, layout, or template logic here.
 * This file is purely about content/copy.
 */

// ─── KPI TYPE MAPPING ────────────────────────────────────────────────────────
// Assign every default KPI a module type so filteredKPIs() can filter correctly.
const DEFAULT_KPIS = {
    digital: [
        { label: 'ROAS / Cost Ratio', desc: 'Mengukur efisiensi iklan dan dampaknya terhadap revenue.', type: 'digital' },
        { label: 'Cost per Purchase', desc: 'Memantau biaya yang dikeluarkan untuk setiap transaksi.', type: 'digital' },
        { label: 'Revenue Growth', desc: 'Menilai pertumbuhan bisnis secara keseluruhan.', type: 'digital' },
        { label: 'Conversion Rate', desc: 'Mengukur kualitas traffic dan performa funnel.', type: 'digital' },
        { label: 'Cost per Click (CPC)', desc: 'Mengevaluasi efisiensi biaya klik pada setiap campaign yang berjalan.', type: 'digital' },
    ],
    creative: [
        { label: 'Creative Performance Ratio', desc: 'Menilai efektivitas konten dan materi iklan secara keseluruhan.', type: 'creative' },
        { label: 'Content Engagement Rate', desc: 'Mengukur tingkat interaksi audiens terhadap setiap konten.', type: 'creative' },
        { label: 'Creative Output Volume', desc: 'Melacak jumlah aset kreatif yang diproduksi per periode.', type: 'creative' },
        { label: 'Brand Consistency Score', desc: 'Mengevaluasi konsistensi identitas visual di seluruh materi brand.', type: 'creative' },
        { label: 'Asset Revision Rate', desc: 'Mengukur efisiensi proses kreatif dari brief hingga approval.', type: 'creative' },
    ],
};

const BUNDLING_KPIS = [
    { label: 'ROAS / Cost Ratio', desc: 'Mengukur efisiensi iklan dan dampaknya terhadap revenue.', type: 'digital' },
    { label: 'Cost per Purchase', desc: 'Memantau biaya yang dikeluarkan untuk setiap transaksi.', type: 'digital' },
    { label: 'Revenue Growth', desc: 'Menilai pertumbuhan bisnis secara keseluruhan.', type: 'digital' },
    { label: 'Creative Performance Ratio', desc: 'Menilai efektivitas konten dan materi iklan secara keseluruhan.', type: 'creative' },
    { label: 'Content Engagement Rate', desc: 'Mengukur tingkat interaksi audiens terhadap setiap konten.', type: 'creative' },
];

// ─── EXECUTIVE SUMMARY ───────────────────────────────────────────────────────
function getExecutiveSummary(modules) {
    if (modules.digital && modules.creative) {
        return (
            'Digivise hadir sebagai integrated growth partner yang menggabungkan kekuatan ' +
            'performance marketing dan creative production dalam satu ekosistem kerja yang terkoordinasi. ' +
            'Kami membantu brand Anda tumbuh melalui iklan yang efisien, konten yang relevan, ' +
            'dan sistem evaluasi berbasis data yang konsisten.'
        );
    }
    if (modules.digital) {
        return (
            'Digivise hadir sebagai growth partner yang membantu brand mengambil keputusan berbasis data, ' +
            'membangun sistem evaluasi yang rapi, serta mendorong pertumbuhan yang berkelanjutan ' +
            'melalui performance marketing.'
        );
    }
    if (modules.creative) {
        return (
            'Digivise hadir sebagai creative partner yang membantu brand membangun identitas visual yang kuat, ' +
            'memproduksi konten berkualitas tinggi, dan memastikan setiap materi komunikasi ' +
            'mencerminkan nilai dan positioning brand Anda secara konsisten.'
        );
    }
    return '';
}

// ─── EXECUTIVE BADGES (Page 2) ───────────────────────────────────────────────
function getExecBadges(modules) {
    if (modules.digital && modules.creative) {
        return ['PERFORMANCE MARKETING', 'CREATIVE PRODUCTION', 'INTEGRATED STRATEGY', 'DATA-DRIVEN', 'GROWTH PARTNER'];
    }
    if (modules.digital) {
        return ['PERFORMANCE MARKETING', 'DATA-DRIVEN', 'GROWTH PARTNER'];
    }
    if (modules.creative) {
        return ['CREATIVE PRODUCTION', 'BRAND IDENTITY', 'CONTENT STRATEGY'];
    }
    return [];
}

// ─── KEY FINDINGS ─────────────────────────────────────────────────────────────
function getKeyFindings(modules) {
    if (modules.digital && modules.creative) {
        // Hybrid: 2 digital + 2 creative (max 4)
        return [
            { icon: 'revenue', label: 'Revenue', desc: '[Deskripsi kondisi revenue klien]' },
            { icon: 'campaign', label: 'Campaign', desc: '[Deskripsi kondisi campaign klien]' },
            { icon: 'performa', label: 'Creative', desc: '[Deskripsi kondisi creative & konten klien]' },
            { icon: 'evaluasi', label: 'Evaluasi', desc: '[Deskripsi kondisi evaluasi menyeluruh]' },
        ];
    }
    if (modules.digital) {
        return [
            { icon: 'revenue', label: 'Revenue', desc: '[Deskripsi kondisi revenue klien]' },
            { icon: 'campaign', label: 'Campaign', desc: '[Deskripsi kondisi campaign klien]' },
            { icon: 'performa', label: 'Performa', desc: '[Deskripsi kondisi performa klien]' },
            { icon: 'evaluasi', label: 'Evaluasi', desc: '[Deskripsi kondisi evaluasi klien]' },
        ];
    }
    if (modules.creative) {
        return [
            { icon: 'performa', label: 'Creative', desc: '[Deskripsi kondisi aset kreatif klien]' },
            { icon: 'campaign', label: 'Konten', desc: '[Deskripsi kondisi produksi konten klien]' },
            { icon: 'clipboard', label: 'Branding', desc: '[Deskripsi konsistensi identitas visual klien]' },
            { icon: 'evaluasi', label: 'Evaluasi', desc: '[Deskripsi kondisi performa konten klien]' },
        ];
    }
    return [];
}

// ─── KEY FINDINGS INTRO ───────────────────────────────────────────────────────
function getKeyFindingsIntro(modules) {
    if (modules.digital && modules.creative) {
        return (
            'Berdasarkan diskusi awal, kami mengidentifikasi kondisi utama yang memengaruhi ' +
            'performa marketing dan ekosistem kreatif brand Anda—baik dari sisi iklan berbayar ' +
            'maupun produksi konten.'
        );
    }
    if (modules.digital) {
        return (
            'Berdasarkan diskusi dan peninjauan awal bersama tim klien, kami mencatat beberapa kondisi utama ' +
            'yang saat ini memengaruhi performa bisnis dan aktivitas pemasaran.'
        );
    }
    if (modules.creative) {
        return (
            'Berdasarkan diskusi awal, kami mengidentifikasi beberapa kondisi utama yang memengaruhi ' +
            'ekosistem kreatif dan komunikasi visual brand Anda.'
        );
    }
    return '';
}

// ─── KPI FILTER ──────────────────────────────────────────────────────────────
/**
 * Filter or generate KPIs based on active modules.
 * If caller provides kpis array from API payload, we use that directly.
 * Otherwise, we generate defaults. Max 5 items.
 */
function getKPIs(modules, incomingKpis) {
    // If caller sent typed KPIs (with .type field), filter by module
    if (incomingKpis && incomingKpis.length > 0 && incomingKpis[0].type) {
        return incomingKpis.filter(kpi => {
            if (modules.digital && modules.creative) return true;
            if (modules.digital) return kpi.type === 'digital';
            if (modules.creative) return kpi.type === 'creative';
            return false;
        }).slice(0, 5);
    }

    // If caller sent untyped KPIs, use them as-is (passthrough, max 5)
    if (incomingKpis && incomingKpis.length > 0) {
        return incomingKpis.slice(0, 5);
    }

    // Generate defaults
    if (modules.digital && modules.creative) return BUNDLING_KPIS.slice(0, 5);
    if (modules.digital) return DEFAULT_KPIS.digital.slice(0, 5);
    if (modules.creative) return DEFAULT_KPIS.creative.slice(0, 5);
    return [];
}

// ─── KPI SUBTITLE LABEL (shown on Page 5) ────────────────────────────────────
function getKPISubtitle(modules) {
    if (modules.digital && modules.creative) return 'DIGITAL & CREATIVE';
    if (modules.digital) return 'DIGITAL MARKETING';
    if (modules.creative) return 'CREATIVE SERVICES';
    return 'MARKETING';
}

// ─── WORKFLOW ─────────────────────────────────────────────────────────────────
function getWorkflow(modules, incomingWorkflow) {
    // If caller provided a full workflow, use it (passthrough)
    if (incomingWorkflow && incomingWorkflow.steps && incomingWorkflow.steps.length > 0) {
        return {
            subtitle: incomingWorkflow.subtitle || getWorkflowSubtitle(modules),
            steps: incomingWorkflow.steps.slice(0, 5),
        };
    }

    if (modules.digital && modules.creative) {
        return {
            subtitle: 'Alur kerja terintegrasi: digital performance & creative production dalam satu siklus',
            steps: [
                { num: 1, label: 'Onboarding & Brand Audit', desc: 'Pemahaman kondisi brand: data iklan, aset kreatif, dan positioning.' },
                { num: 2, label: 'Integrated Strategy', desc: 'Penyusunan strategi campaign dan brief kreatif secara bersamaan.' },
                { num: 3, label: 'Creative & Campaign Execution', desc: 'Produksi aset, setup campaign, dan A/B testing secara paralel.' },
                { num: 4, label: 'Evaluasi & Iterasi', desc: 'Review performa iklan dan kualitas konten secara berkala.' },
                { num: 5, label: 'Optimization & Scaling', desc: 'Scaling campaign dengan creative refresh berbasis data.' },
            ],
        };
    }

    if (modules.digital) {
        return {
            subtitle: 'Alur kerja untuk mengoptimalkan campaign bisnis anda',
            steps: [
                { num: 1, label: 'Onboarding dan audit awal', desc: 'Pengumpulan data dan pemahaman kondisi brand.' },
                { num: 2, label: 'Strategy alignment', desc: 'Penentuan arah strategi dan prioritas.' },
                { num: 3, label: 'Implementasi dan testing', desc: 'Implementasi campaign dan creative testing.' },
                { num: 4, label: 'Evaluasi rutin', desc: 'Evaluasi dan penyesuaian berdasarkan performa.' },
                { num: 5, label: 'Optimization dan scaling', desc: 'Insight dan rekomendasi pengembangan.' },
            ],
        };
    }

    if (modules.creative) {
        return {
            subtitle: 'Alur kerja produksi kreatif yang terstruktur dan on-brand',
            steps: [
                { num: 1, label: 'Brand Immersion', desc: 'Memahami brand identity, target audiens, dan tone of voice.' },
                { num: 2, label: 'Creative Brief', desc: 'Penyusunan brief dan konsep kreatif berdasarkan input klien.' },
                { num: 3, label: 'Produksi & Review', desc: 'Eksekusi aset kreatif dan siklus revisi terstruktur.' },
                { num: 4, label: 'Quality Assurance', desc: 'Validasi konsistensi visual dan brand guideline.' },
                { num: 5, label: 'Delivery & Dokumentasi', desc: 'Pengiriman aset final dan dokumentasi untuk penggunaan ulang.' },
            ],
        };
    }

    return { subtitle: '', steps: [] };
}

function getWorkflowSubtitle(modules) {
    if (modules.digital && modules.creative) return 'Alur kerja terintegrasi: digital performance & creative production';
    if (modules.digital) return 'Alur kerja untuk mengoptimalkan campaign bisnis anda';
    if (modules.creative) return 'Alur kerja produksi kreatif yang terstruktur dan on-brand';
    return '';
}

// ─── WORKFLOW SUBTITLE LABEL (shown on Page 6 sub-row) ───────────────────────
function getWorkflowLabel(modules) {
    if (modules.digital && modules.creative) return 'DIGITAL & CREATIVE';
    if (modules.digital) return 'DIGITAL MARKETING';
    if (modules.creative) return 'CREATIVE SERVICES';
    return 'MARKETING';
}

// ─── SCOPE OF WORK ────────────────────────────────────────────────────────────
const SCOPE_CATEGORIES = {
    shared: [
        {
            group: 'shared',
            title: 'STRATEGY & ANALYSIS',
            items: [
                { text: 'Audit performa akun dan data historis', tag: 'INCLUDED' },
                { text: 'Identifikasi produk dan funnel prioritas', tag: 'INCLUDED' },
                { text: 'Penyusunan strategi berbasis data', tag: 'INCLUDED' },
                { text: 'Advanced funnel & SKU expansion analysis', tag: 'PHASE 2' },
            ],
        },
        {
            group: 'shared',
            title: 'MONITORING & REPORTING',
            items: [
                { text: 'Monitoring performa harian', tag: 'INCLUDED' },
                { text: 'Insight mingguan', tag: 'INCLUDED' },
                { text: 'Evaluasi dan penyesuaian strategi bulanan', tag: 'INCLUDED' },
                { text: 'Dashboard lanjutan & automation reporting', tag: 'OPTIONAL' },
            ],
        },
    ],
    'digital-only': [
        {
            group: 'digital-only',
            title: 'CAMPAIGN EXECUTION',
            items: [
                { text: 'Setup dan optimasi campaign', tag: 'INCLUDED' },
                { text: 'Budget dan bid management', tag: 'INCLUDED' },
                { text: 'Audience dan placement optimization', tag: 'INCLUDED' },
                { text: 'Scaling agresif multi-campaign', tag: 'PHASE 2' },
            ],
        },
        {
            group: 'digital-only',
            title: 'CREATIVE & MESSAGING',
            items: [
                { text: 'Penyusunan creative brief', tag: 'INCLUDED' },
                { text: 'Testing dan iterasi creative', tag: 'INCLUDED' },
                { text: 'Analisis performa creative', tag: 'INCLUDED' },
                { text: 'Eksplorasi format creative lanjutan', tag: 'OPTIONAL' },
            ],
        },
    ],
    'creative-only': [
        {
            group: 'creative-only',
            title: 'CONTENT PRODUCTION',
            items: [
                { text: 'Produksi foto & video produk', tag: 'INCLUDED' },
                { text: 'Desain visual untuk social media', tag: 'INCLUDED' },
                { text: 'Copywriting & caption strategy', tag: 'INCLUDED' },
                { text: 'Motion graphic & animasi pendek', tag: 'PHASE 2' },
            ],
        },
        {
            group: 'creative-only',
            title: 'BRAND IDENTITY',
            items: [
                { text: 'Brand guideline & visual system', tag: 'INCLUDED' },
                { text: 'Template desain yang konsisten', tag: 'INCLUDED' },
                { text: 'Audit konsistensi materi brand', tag: 'INCLUDED' },
                { text: 'Brand book & asset library lengkap', tag: 'OPTIONAL' },
            ],
        },
    ],
    bundling: [
        {
            group: 'digital-only',
            title: 'CAMPAIGN EXECUTION',
            items: [
                { text: 'Setup dan optimasi campaign', tag: 'INCLUDED' },
                { text: 'Budget dan bid management', tag: 'INCLUDED' },
                { text: 'Audience dan placement optimization', tag: 'INCLUDED' },
                { text: 'Scaling agresif multi-campaign', tag: 'PHASE 2' },
            ],
        },
        {
            group: 'creative-only',
            title: 'CONTENT PRODUCTION',
            items: [
                { text: 'Produksi foto & video produk', tag: 'INCLUDED' },
                { text: 'Desain visual untuk social media', tag: 'INCLUDED' },
                { text: 'Copywriting & caption strategy', tag: 'INCLUDED' },
                { text: 'Motion graphic & animasi pendek', tag: 'PHASE 2' },
            ],
        },
    ],
};

function getScopeCategories(modules, incomingScope) {
    // If caller passes scopeOfWork with group annotations → filter by module
    if (incomingScope && incomingScope.categories && incomingScope.categories.length > 0) {
        const cats = incomingScope.categories;
        // If categories have group field, filter; otherwise passthrough all
        const hasGrouping = cats.some(c => c.group);
        if (!hasGrouping) return cats; // passthrough untyped

        return cats.filter(cat => {
            const g = cat.group;
            if (!g || g === 'shared') return true;
            if (modules.digital && modules.creative) return true;
            if (modules.digital) return g !== 'creative-only';
            if (modules.creative) return g !== 'digital-only';
            return true;
        });
    }

    // Generate defaults
    const shared = SCOPE_CATEGORIES['shared'];
    const digital = SCOPE_CATEGORIES['digital-only'];
    const creative = SCOPE_CATEGORIES['creative-only'];
    const bundling = SCOPE_CATEGORIES['bundling'];

    if (modules.digital && modules.creative) {
        // 4 blocks: Strategy+Analysis, Campaign Execution, Content Production, Monitoring+Reporting
        return [shared[0], ...bundling, shared[1]];
    }
    if (modules.digital) return [shared[0], ...digital, shared[1]];
    if (modules.creative) return [shared[0], ...creative, shared[1]];
    return [];
}

function getScopeSubtitle(modules) {
    if (modules.digital && modules.creative) return 'Digital Marketing & Creative Services';
    if (modules.digital) return 'Digital Marketing';
    if (modules.creative) return 'Creative Services';
    return 'Marketing';
}

// ─── PRICING POSITIONING COPY (Page 9, above cards when bundling) ─────────────
function getBundlingPositioningCopy(modules) {
    if (modules.digital && modules.creative) {
        return 'Paket bundling berikut mencakup layanan digital marketing dan creative production dalam harga yang lebih efisien.';
    }
    return null; // null = no copy shown
}

// ─── TERMS EXTRA ITEMS (Page 10) ─────────────────────────────────────────────
function getTermsExtraItems(modules) {
    if (modules.creative) {
        return ['Feedback & approval aset kreatif sesuai jadwal yang disepakati'];
    }
    return [];
}

// ─── EXPORTS ──────────────────────────────────────────────────────────────────
module.exports = {
    getExecutiveSummary,
    getExecBadges,
    getKeyFindings,
    getKeyFindingsIntro,
    getKPIs,
    getKPISubtitle,
    getWorkflow,
    getWorkflowLabel,
    getScopeCategories,
    getScopeSubtitle,
    getBundlingPositioningCopy,
    getTermsExtraItems,
};
