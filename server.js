/**
 * server.js
 *
 * Express webhook server — receives proposal data from Lovable via ngrok
 * and triggers PDF generation.
 *
 * Endpoints:
 *   GET  /health          — health check
 *   GET  /ngrok-url       — returns the active ngrok public URL
 *   POST /generate        — generate proposal PDF from JSON payload
 *   GET  /download/:file  — download generated PDF
 *   GET  /list            — list all generated PDFs
 *   POST /preview         — render HTML preview (no PDF generated)
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const http = require('http');

const generateProposal = require('./execution/generate_proposal');

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== MIDDLEWARE ====================
app.use(cors());                                        // allow all origins (Lovable)
app.use(bodyParser.json({ limit: '5mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

// ==================== HELPERS ====================
/**
 * Fetch the active ngrok tunnel URL from ngrok's local API.
 * Returns null if ngrok is not running.
 */
function getNgrokUrl() {
    return new Promise((resolve) => {
        const req = http.get('http://127.0.0.1:4040/api/tunnels', (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const { tunnels } = JSON.parse(data);
                    const https = tunnels.find(t => t.proto === 'https');
                    resolve(https ? https.public_url : (tunnels[0]?.public_url || null));
                } catch {
                    resolve(null);
                }
            });
        });
        req.on('error', () => resolve(null));
        req.setTimeout(1500, () => { req.destroy(); resolve(null); });
    });
}

// ==================== HEALTH CHECK ====================
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'proposal-generator',
        timestamp: new Date().toISOString()
    });
});

// ==================== NGROK URL ====================
app.get('/ngrok-url', async (req, res) => {
    const url = await getNgrokUrl();
    if (url) {
        res.json({ success: true, ngrokUrl: url, generateEndpoint: `${url}/generate` });
    } else {
        res.status(503).json({ success: false, error: 'ngrok not running or not accessible' });
    }
});

// ==================== GENERATE PROPOSAL ====================
app.post('/generate', async (req, res) => {
    const data = req.body;
    console.log(`\n[server] POST /generate — client: "${data.clientName || '(no name)'}"`);

    // Log full payload to .tmp for debugging
    const tmpDir = path.join(__dirname, '.tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(
        path.join(tmpDir, 'last_payload.json'),
        JSON.stringify(data, null, 2),
        'utf8'
    );
    console.log(`[server] Full payload saved → .tmp/last_payload.json`);

    if (!data.clientName) {
        return res.status(400).json({ success: false, error: 'clientName is required' });
    }

    try {
        const result = await generateProposal(data);

        // Detect public URL from ngrok if running, otherwise fall back to localhost
        const ngrokUrl = await getNgrokUrl();
        const baseUrl = ngrokUrl || `http://localhost:${PORT}`;
        const downloadUrl = `${baseUrl}/download/${result.filename}`;

        console.log(`[server] ✅ PDF ready: ${downloadUrl}`);
        res.json({ success: true, pdfPath: result.pdfPath, filename: result.filename, downloadUrl });

    } catch (err) {
        console.error('[server] ❌ Generation failed:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ==================== DOWNLOAD PDF ====================
app.get('/download/:filename', (req, res) => {
    const outputDir = path.join(__dirname, process.env.OUTPUT_DIR || 'output');
    const filePath = path.join(outputDir, req.params.filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, error: 'File not found' });
    }

    res.download(filePath);
});

// ==================== LIST PDFs ====================
app.get('/list', (req, res) => {
    const outputDir = path.join(__dirname, process.env.OUTPUT_DIR || 'output');
    if (!fs.existsSync(outputDir)) {
        return res.json({ success: true, files: [] });
    }
    const files = fs.readdirSync(outputDir)
        .filter(f => f.endsWith('.pdf'))
        .map(f => {
            const stat = fs.statSync(path.join(outputDir, f));
            return {
                filename: f,
                sizeKB: Math.round(stat.size / 1024),
                createdAt: stat.birthtime.toISOString(),
                downloadUrl: `http://localhost:${PORT}/download/${f}`
            };
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, count: files.length, files });
});

// ==================== HTML PREVIEW ====================
/**
 * POST /preview
 * Same body as /generate, but returns raw HTML instead of generating a PDF.
 * Useful for quick visual verification in browser before committing to PDF.
 */
app.post('/preview', async (req, res) => {
    const data = req.body;
    if (!data.clientName) {
        return res.status(400).json({ success: false, error: 'clientName is required' });
    }

    try {
        const ejs = require('ejs');
        const CM = require('./execution/content_modules');
        const genModule = require('./execution/generate_proposal');
        const DUMMY_DATA = genModule.__dummyData || {};
        const resolvePricing = genModule.__resolvePricing;
        const resolveApproach = genModule.__resolveApproach;
        const resolveTerms = genModule.__resolveTerms;

        // Reuse the same resolution logic inline
        const serviceType = (data.serviceType || 'digital').toLowerCase();
        const isDigital = serviceType === 'digital' || serviceType === 'bundling';
        const isCreative = serviceType === 'creative' || serviceType === 'bundling';
        const modules = { digital: isDigital, creative: isCreative };

        if (!modules.digital && !modules.creative) {
            return res.status(400).json({ success: false, error: `Invalid serviceType: "${data.serviceType}"` });
        }

        const termsExtraItems = CM.getTermsExtraItems(modules);

        // Shared helper (same as generate_proposal.js)
        const hasText = (v) => typeof v === 'string' && v.trim().length > 0;

        const keyFindings = (data.keyFindings && data.keyFindings.length > 0 && data.keyFindings.some(f => hasText(f.desc)))
            ? data.keyFindings.slice(0, 4) : CM.getKeyFindings(modules);
        const challenges = (data.challenges && data.challenges.length > 0 && data.challenges.some(c => hasText(c.desc)))
            ? data.challenges.slice(0, 5) : DUMMY_DATA.challenges.slice(0, 5);
        const validObjectives = (data.objectives || []).filter(o => hasText(o));
        const objectives = validObjectives.length > 0 ? validObjectives : DUMMY_DATA.objectives;
        const scopeHasContent = data.scopeOfWork && data.scopeOfWork.categories &&
            data.scopeOfWork.categories.some(cat => cat.items && cat.items.some(item => hasText(item.text)));

        const payload = Object.assign({}, DUMMY_DATA, data, {
            modules, serviceType, isDigital, isCreative,
            executiveSummary: hasText(data.executiveSummary) ? data.executiveSummary : CM.getExecutiveSummary(modules),
            execBadges: CM.getExecBadges(modules),
            keyFindingsIntro: hasText(data.keyFindingsIntro) ? data.keyFindingsIntro : CM.getKeyFindingsIntro(modules),
            keyFindings,
            challenges,
            objectives,
            kpis: CM.getKPIs(modules, data.kpis && data.kpis.length > 0 ? data.kpis : null),
            kpiSubtitle: CM.getKPISubtitle(modules),
            workflow: CM.getWorkflow(modules, data.workflow && data.workflow.steps && data.workflow.steps.length > 0 ? data.workflow : null),
            workflowLabel: CM.getWorkflowLabel(modules),
            resolvedScopeCategories: CM.getScopeCategories(modules, scopeHasContent ? data.scopeOfWork : null),
            resolvedScopeSubtitle: CM.getScopeSubtitle(modules),
            bundlingCopy: CM.getBundlingPositioningCopy(modules),
            pricing: resolvePricing ? resolvePricing(data.pricing, serviceType) : DUMMY_DATA.pricing,
            approach: resolveApproach ? resolveApproach(data.approach) : DUMMY_DATA.approach,
            terms: resolveTerms ? resolveTerms(data.terms, termsExtraItems) : DUMMY_DATA.terms,
            stats: {
                brands: (data.stats && hasText(data.stats.brands)) ? data.stats.brands : '+50 Brands',
                conversionRate: (data.stats && hasText(data.stats.conversionRate)) ? data.stats.conversionRate : '+70% Conversion Rate',
            },
            tagline: hasText(data.tagline) ? data.tagline : 'DIGIVISE EDUCATION',
        });

        const templatePath = path.join(__dirname, 'templates/proposal_template.ejs');
        const html = await ejs.renderFile(templatePath, payload, { async: true });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);

    } catch (err) {
        console.error('[server] ❌ Preview failed:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});


// ==================== START ====================
app.listen(PORT, async () => {
    console.log(`\n🚀 Proposal Generator Server`);
    console.log(`   Local    : http://localhost:${PORT}`);
    console.log(`   Health   : http://localhost:${PORT}/health`);
    console.log(`   Generate : POST http://localhost:${PORT}/generate`);
    console.log(`   Preview  : POST http://localhost:${PORT}/preview`);
    console.log(`   List     : GET  http://localhost:${PORT}/list`);

    // Try to show ngrok URL if already running
    const ngrokUrl = await getNgrokUrl();
    if (ngrokUrl) {
        console.log(`\n🌐 ngrok tunnel active!`);
        console.log(`   Public   : ${ngrokUrl}`);
        console.log(`   Endpoint : ${ngrokUrl}/generate\n`);
    } else {
        console.log(`\n   ngrok  : not running — start with: ngrok http ${PORT}\n`);
    }
});
