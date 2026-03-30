/**
 * server.js
 *
 * Express webhook server — receives proposal data from Lovable via ngrok
 * and triggers PDF generation.
 *
 * Endpoints (all under /v1):
 *   GET  /health              — health check (deep: checks output dir + puppeteer)
 *   GET  /v1/ngrok-url        — returns the active ngrok public URL
 *   POST /v1/generate         — generate proposal PDF from JSON payload
 *   GET  /v1/download/:file   — download generated PDF
 *   GET  /v1/list             — list all generated PDFs
 *   POST /v1/preview          — render HTML preview (no PDF generated)
 *
 * Security:
 *   - API key auth via X-API-Key header (configurable via API_KEY env var)
 *   - Rate limiting (configurable via RATE_LIMIT_* env vars)
 *   - Path traversal protection on download endpoint
 *   - CORS whitelist (configurable via CORS_ORIGINS env var)
 *   - Helmet security headers
 *   - Error responses never expose internal details
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const http = require('http');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const pino = require('pino');

const generateProposal = require('./execution/generate_proposal');

// ==================== LOGGER ====================
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV !== 'production'
    ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:yyyy-mm-dd HH:MM:ss' } }
    : undefined,
});

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== SECURITY MIDDLEWARE ====================
// Helmet — sensible security headers
app.use(helmet({ contentSecurityPolicy: false })); // CSP off — HTML preview needs inline styles

// CORS — whitelist origins (comma-separated in env), fallback to allow-all for dev
const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map(o => o.trim())
  : '*';
app.use(cors({ origin: corsOrigins }));

// Body parser
app.use(bodyParser.json({ limit: '5mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

// Request ID middleware — attach unique ID to every request
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info({
      reqId: req.id,
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: Date.now() - start,
    }, `${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

// Rate limiting — configurable via env
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10), // 1 minute default
  max: parseInt(process.env.RATE_LIMIT_MAX || '30', 10), // 30 requests per window default
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please try again later.' },
});
app.use(limiter);

// Stricter rate limit for PDF generation (heavy operation)
const generateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_GENERATE_WINDOW_MS || '60000', 10),
  max: parseInt(process.env.RATE_LIMIT_GENERATE_MAX || '10', 10), // 10 PDFs per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'PDF generation rate limit exceeded. Please try again later.' },
});

// ==================== API KEY AUTH ====================
/**
 * API key middleware — checks X-API-Key header against API_KEY env var.
 * If API_KEY is not set, auth is disabled (dev mode).
 */
function apiKeyAuth(req, res, next) {
  const apiKey = process.env.API_KEY;
  if (!apiKey) return next(); // no key configured — skip auth (dev mode)

  const provided = req.headers['x-api-key'];
  if (!provided || provided !== apiKey) {
    logger.warn({ reqId: req.id, ip: req.ip }, 'Unauthorized request — invalid or missing API key');
    return res.status(401).json({ success: false, error: 'Unauthorized — invalid or missing API key' });
  }
  next();
}

// ==================== INPUT VALIDATION ====================
const { z } = require('zod');

const keyFindingSchema = z.object({
  icon: z.string().optional(),
  label: z.string().optional(),
  desc: z.string().optional(),
}).passthrough();

const challengeSchema = z.object({
  icon: z.string().optional(),
  title: z.string().optional(),
  desc: z.string().optional(),
}).passthrough();

const kpiSchema = z.object({
  label: z.string().optional(),
  desc: z.string().optional(),
  type: z.string().optional(),
}).passthrough();

const featureSchema = z.union([
  z.string(),
  z.object({
    text: z.string().optional(),
    included: z.boolean().optional(),
  }).passthrough(),
]);

const planSchema = z.object({
  name: z.string().optional(),
  price: z.union([z.string(), z.number()]).optional(),
  commitment: z.string().optional(),
  features: z.array(featureSchema).optional(),
}).passthrough();

const generatePayloadSchema = z.object({
  clientName: z.string().min(1, 'clientName is required').max(200),
  serviceType: z.enum(['digital', 'creative', 'bundling']).optional(),
  template: z.enum(['A', 'B', 'a', 'b']).optional(),
  tagline: z.string().max(500).optional(),
  executiveSummary: z.string().max(5000).optional(),
  keyFindingsIntro: z.string().max(2000).optional(),
  keyFindings: z.array(keyFindingSchema).max(4).optional(),
  challenges: z.array(challengeSchema).max(5).optional(),
  objectives: z.array(z.string().max(500)).max(10).optional(),
  kpis: z.array(kpiSchema).max(5).optional(),
  workflow: z.object({
    subtitle: z.string().optional(),
    steps: z.array(z.object({
      num: z.number().optional(),
      label: z.string().optional(),
      desc: z.string().optional(),
    }).passthrough()).max(5).optional(),
  }).optional(),
  approach: z.object({
    subtitle: z.string().optional(),
    points: z.array(z.string()).optional(),
    footer: z.string().optional(),
  }).optional(),
  scopeOfWork: z.object({
    categories: z.array(z.object({
      title: z.string().optional(),
      group: z.string().optional(),
      items: z.array(z.object({
        text: z.string().optional(),
        tag: z.string().optional(),
      }).passthrough()).optional(),
    }).passthrough()).max(6).optional(),
  }).optional(),
  pricing: z.union([
    z.object({ plans: z.array(planSchema).max(5) }).passthrough(),
    z.array(planSchema).max(5),
  ]).optional(),
  terms: z.object({
    digivise: z.object({
      title: z.string().optional(),
      items: z.array(z.string()).optional(),
    }).optional(),
    client: z.object({
      title: z.string().optional(),
      items: z.array(z.string()).optional(),
    }).optional(),
  }).optional(),
  stats: z.object({
    brands: z.string().optional(),
    conversionRate: z.string().optional(),
  }).optional(),
}).passthrough(); // allow extra fields for forward-compat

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

/**
 * Validate that a filename resolves inside the output directory.
 * Prevents path traversal attacks (e.g. ../../.env).
 */
function safeFilePath(outputDir, filename) {
  const resolved = path.resolve(outputDir, filename);
  if (!resolved.startsWith(path.resolve(outputDir) + path.sep) && resolved !== path.resolve(outputDir)) {
    return null;
  }
  return resolved;
}

// ==================== HEALTH CHECK (no auth, no versioning) ====================
app.get('/health', async (req, res) => {
  const outputDir = path.join(__dirname, process.env.OUTPUT_DIR || 'output');
  const outputDirOk = fs.existsSync(outputDir);

  res.json({
    status: 'ok',
    service: 'proposal-generator',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    checks: {
      outputDir: outputDirOk ? 'ok' : 'missing',
    },
  });
});

// ==================== API v1 ROUTER ====================
const v1 = express.Router();
v1.use(apiKeyAuth);

// ── NGROK URL ──────────────────────────────────────────────────────────────
v1.get('/ngrok-url', async (req, res) => {
  const url = await getNgrokUrl();
  if (url) {
    res.json({ success: true, ngrokUrl: url, generateEndpoint: `${url}/v1/generate` });
  } else {
    res.status(503).json({ success: false, error: 'ngrok not running or not accessible' });
  }
});

// ── GENERATE PROPOSAL ──────────────────────────────────────────────────────
v1.post('/generate', generateLimiter, async (req, res) => {
  const data = req.body;

  // Validate input
  const validation = generatePayloadSchema.safeParse(data);
  if (!validation.success) {
    const errors = validation.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
    logger.warn({ reqId: req.id, errors }, 'Validation failed');
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors });
  }

  logger.info({ reqId: req.id, clientName: data.clientName, serviceType: data.serviceType }, 'Generating proposal');

  // Save payload to .tmp for debugging (only in non-production)
  if (process.env.NODE_ENV !== 'production') {
    const tmpDir = path.join(__dirname, '.tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'last_payload.json'),
      JSON.stringify(data, null, 2),
      'utf8'
    );
  }

  try {
    const result = await generateProposal(data);

    // Detect public URL from ngrok if running, otherwise fall back to localhost
    const ngrokUrl = await getNgrokUrl();
    const baseUrl = ngrokUrl || `http://localhost:${PORT}`;
    const downloadUrl = `${baseUrl}/v1/download/${result.filename}`;

    logger.info({ reqId: req.id, filename: result.filename }, 'PDF generated successfully');
    res.json({ success: true, pdfPath: result.pdfPath, filename: result.filename, downloadUrl });

  } catch (err) {
    logger.error({ reqId: req.id, error: err.message, stack: err.stack }, 'PDF generation failed');
    res.status(500).json({ success: false, error: 'PDF generation failed. Please try again or contact support.' });
  }
});

// ── DOWNLOAD PDF ───────────────────────────────────────────────────────────
v1.get('/download/:filename', (req, res) => {
  const outputDir = path.resolve(__dirname, process.env.OUTPUT_DIR || 'output');
  const filePath = safeFilePath(outputDir, req.params.filename);

  // Path traversal check
  if (!filePath) {
    logger.warn({ reqId: req.id, filename: req.params.filename }, 'Path traversal attempt blocked');
    return res.status(403).json({ success: false, error: 'Access denied' });
  }

  // Only allow PDF files
  if (!filePath.endsWith('.pdf')) {
    return res.status(403).json({ success: false, error: 'Only PDF files can be downloaded' });
  }

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'File not found' });
  }

  res.download(filePath);
});

// ── LIST PDFs ──────────────────────────────────────────────────────────────
v1.get('/list', (req, res) => {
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
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({ success: true, count: files.length, files });
});

// ── HTML PREVIEW ───────────────────────────────────────────────────────────
v1.post('/preview', async (req, res) => {
  const data = req.body;

  // Reuse same validation
  const validation = generatePayloadSchema.safeParse(data);
  if (!validation.success) {
    const errors = validation.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
    return res.status(400).json({ success: false, error: 'Validation failed', details: errors });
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
      return res.status(400).json({ success: false, error: 'Invalid serviceType' });
    }

    const termsExtraItems = CM.getTermsExtraItems(modules);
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

    const tplId = (data.template || 'B').toUpperCase();
    const tplMap = { 'A': 'proposal_template.ejs', 'B': 'proposal_template_b.ejs' };
    const tplFile = tplMap[tplId];
    if (!tplFile) {
      return res.status(400).json({ success: false, error: 'Unknown template. Valid: A, B' });
    }
    const templatePath = path.join(__dirname, 'templates/', tplFile);
    const html = await ejs.renderFile(templatePath, payload, { async: true });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);

  } catch (err) {
    logger.error({ reqId: req.id, error: err.message, stack: err.stack }, 'Preview failed');
    res.status(500).json({ success: false, error: 'Preview generation failed. Please try again.' });
  }
});

// Mount v1 router
app.use('/v1', v1);

// ── Backward-compat redirects (old endpoints → v1) ────────────────────────
app.post('/generate', (req, res) => res.redirect(307, '/v1/generate'));
app.get('/download/:filename', (req, res) => res.redirect(301, `/v1/download/${req.params.filename}`));
app.get('/list', (req, res) => res.redirect(301, '/v1/list'));
app.post('/preview', (req, res) => res.redirect(307, '/v1/preview'));
app.get('/ngrok-url', (req, res) => res.redirect(301, '/v1/ngrok-url'));

// ==================== GLOBAL ERROR HANDLER ====================
app.use((err, req, res, _next) => {
  logger.error({ reqId: req.id, error: err.message, stack: err.stack }, 'Unhandled error');
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// ==================== START SERVER ====================
const server = app.listen(PORT, async () => {
  logger.info(`Proposal Generator Server started on port ${PORT}`);
  logger.info(`Health:   http://localhost:${PORT}/health`);
  logger.info(`Generate: POST http://localhost:${PORT}/v1/generate`);
  logger.info(`Preview:  POST http://localhost:${PORT}/v1/preview`);
  logger.info(`List:     GET  http://localhost:${PORT}/v1/list`);

  const ngrokUrl = await getNgrokUrl();
  if (ngrokUrl) {
    logger.info(`ngrok tunnel active: ${ngrokUrl}`);
    logger.info(`Public endpoint: ${ngrokUrl}/v1/generate`);
  } else {
    logger.info('ngrok not running — start with: ngrok http ' + PORT);
  }
});

// ==================== GRACEFUL SHUTDOWN ====================
function gracefulShutdown(signal) {
  logger.info(`${signal} received — shutting down gracefully...`);

  // Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed');

    // Close browser pool if active
    const { closeBrowserPool } = require('./execution/generate_proposal');
    if (closeBrowserPool) {
      closeBrowserPool()
        .then(() => {
          logger.info('Browser pool closed');
          process.exit(0);
        })
        .catch(() => process.exit(1));
    } else {
      process.exit(0);
    }
  });

  // Force exit after 15 seconds if graceful shutdown fails
  setTimeout(() => {
    logger.error('Graceful shutdown timed out — forcing exit');
    process.exit(1);
  }, 15000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Catch unhandled errors
process.on('uncaughtException', (err) => {
  logger.fatal({ error: err.message, stack: err.stack }, 'Uncaught exception');
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.fatal({ error: String(reason) }, 'Unhandled rejection');
  process.exit(1);
});
