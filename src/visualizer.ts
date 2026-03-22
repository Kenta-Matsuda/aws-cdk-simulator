import express from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { StackAnalysis } from './types';
import { CostEstimator } from './cost';
import { TemplateParser } from './parser';
import { t } from './i18n';

export class WebVisualizer {
  private static templatesDir: string = '';
  private static currentAnalysis: StackAnalysis;

  static start(analysis: StackAnalysis, port = 3456, templatesDir?: string): Promise<number> {
    this.templatesDir = templatesDir || path.resolve('examples');
    this.currentAnalysis = analysis;
    const self = this;
    const app = express();
    app.get('/', (_req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(self.generateHtml(self.currentAnalysis));
    });
    app.get('/api/data', (_req, res) => {
      const costEstimates = CostEstimator.estimate(self.currentAnalysis.resources);
      res.json({ ...self.currentAnalysis, costEstimates });
    });
    app.get('/api/templates', (_req, res) => {
      try {
        const dir = self.templatesDir;
        if (!fs.existsSync(dir)) { res.json([]); return; }
        const files = fs.readdirSync(dir).filter(f => f.endsWith('.template.json'));
        const templates = files.map(f => {
          const content = fs.readFileSync(path.join(dir, f), 'utf-8');
          const tmpl = JSON.parse(content);
          return { filename: f, description: tmpl.Description || f };
        });
        res.json(templates);
      } catch { res.json([]); }
    });
    app.post('/api/upload', express.json({ limit: '10mb' }), (req, res) => {
      try {
        const body = req.body;
        if (!body || typeof body !== 'object' || !body.template) {
          res.status(400).json({ error: 'Missing template' }); return;
        }
        const tmpl = typeof body.template === 'string' ? JSON.parse(body.template) : body.template;
        if (!tmpl.Resources || typeof tmpl.Resources !== 'object') {
          res.status(400).json({ error: t('vizUploadInvalid') }); return;
        }
        const stackName = body.filename ? String(body.filename).replace(/\.template\.json$|\.json$/i, '') : 'Uploaded';
        self.currentAnalysis = TemplateParser.analyze(tmpl, stackName);
        res.json({ ok: true });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        res.status(400).json({ error: t('vizUploadParseFailed') + ': ' + msg });
      }
    });
    app.get('/api/load', (req, res) => {
      try {
        const filename = String(req.query.template || '');
        if (!filename || !filename.endsWith('.template.json') || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
          res.status(400).json({ error: t('vizInvalidTemplate') }); return;
        }
        const filePath = path.join(self.templatesDir, filename);
        if (!fs.existsSync(filePath)) { res.status(404).json({ error: t('vizTemplateNotFound') }); return; }
        const template = TemplateParser.fromTemplateFile(filePath);
        const stackName = filename.replace('.template.json', '');
        self.currentAnalysis = TemplateParser.analyze(template, stackName);
        res.json({ ok: true });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        res.status(500).json({ error: msg });
      }
    });
    // Serve AWS icons as static assets
    app.use('/icons', express.static(path.resolve(__dirname, '..', 'icons')));
    return new Promise((resolve, reject) => {
      const server = app.listen(port, '127.0.0.1', () => { resolve(port); });
      server.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') { server.close(); resolve(this.start(analysis, port + 1, templatesDir)); }
        else reject(err);
      });
    });
  }

  private static esc(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  /** @internal exposed for testing */
  static generateHtml(analysis: StackAnalysis): string {
    const costEstimates = CostEstimator.estimate(analysis.resources);
    const totalCost = CostEstimator.totalEstimate(costEstimates);
    const warnings = analysis.warnings;
    const nodes = analysis.resources.map(r => ({
      id: r.logicalId, type: r.type, service: r.service,
      resourceType: r.resourceType, properties: r.properties,
      deletionPolicy: r.deletionPolicy
    }));
    const edges = analysis.dependencies.map((d, i) => ({
      id: `e${i}`, source: d.source, target: d.target,
      type: d.type, label: d.reference || d.type
    }));
    const e = this.esc.bind(this);

    return /* html */`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${e(t('vizPageTitle', analysis.stackName))}</title>
<style>
:root{--c-compute:#ED7100;--c-storage:#3F8624;--c-db:#3B48CC;--c-net:#8C4FFF;--c-sec:#DD344C;--c-integ:#E7157B;--c-mgmt:#E7157B;--c-dev:#C925D1;--bg0:#0d1117;--bg1:#161b22;--bg2:#1c2128;--bg3:#21262d;--bdr:#30363d;--t1:#e6edf3;--t2:#8b949e;--accent:#ff9900;--accent2:#ffb84d;--radius:8px;}
*{margin:0;padding:0;box-sizing:border-box;}
body{font-family:-apple-system,'Segoe UI',system-ui,'Helvetica Neue',sans-serif;background:var(--bg0);color:var(--t1);overflow:hidden;height:100vh;}

/* === HEADER === */
.hdr{background:linear-gradient(135deg,#161b22 0%,#1c2333 50%,#232f3e 100%);border-bottom:1px solid var(--bdr);z-index:20;display:flex;flex-direction:column;}
.hdr-top{display:flex;justify-content:space-between;align-items:center;padding:10px 20px 8px;}
.hdr-top h1{font-size:17px;color:var(--accent);display:flex;align-items:center;gap:8px;font-weight:700;letter-spacing:-.3px;}
.hdr-top h1 svg{width:28px;height:28px;}
.hdr-top .si{font-size:11px;color:var(--t2);margin-top:1px;display:flex;align-items:center;gap:6px;}
.hdr-top .si .stack-name{color:var(--t1);font-weight:500;}
.hdr-right{display:flex;align-items:center;gap:8px;}

/* toolbar */
.toolbar{display:flex;align-items:center;padding:0 20px 10px;gap:0;}
.tool-group{display:flex;align-items:center;gap:8px;padding:0 16px;}
.tool-group:first-child{padding-left:0;}
.tool-sep{width:1px;height:24px;background:var(--bdr);flex-shrink:0;}

/* template selector */
.tsel-label{color:var(--t2);font-size:11px;white-space:nowrap;}
.tsel-select{background:var(--bg0);color:var(--t1);border:1px solid var(--bdr);border-radius:var(--radius);padding:6px 28px 6px 10px;font-size:12px;max-width:300px;cursor:pointer;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='%238b949e'%3E%3Cpath d='M2 4l4 4 4-4'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;transition:border-color .15s;}
.tsel-select:focus{outline:none;border-color:var(--accent);}
.tsel-select:hover{border-color:var(--t2);}

/* action buttons (upload, etc) */
.act-btn{display:inline-flex;align-items:center;gap:5px;background:var(--bg0);color:var(--t1);border:1px solid var(--bdr);border-radius:var(--radius);padding:6px 12px;font-size:12px;cursor:pointer;white-space:nowrap;transition:all .15s;text-decoration:none;}
.act-btn:hover{border-color:var(--accent);color:var(--accent);}
.act-btn svg{width:14px;height:14px;opacity:.7;}
.act-btn:hover svg{opacity:1;}
.act-btn input{display:none;}
.tpl-loading{display:none;color:var(--accent);font-size:11px;}.tpl-loading.vis{display:inline-flex;align-items:center;gap:4px;}
.tpl-loading::before{content:'';width:12px;height:12px;border:2px solid var(--bdr);border-top-color:var(--accent);border-radius:50%;animation:spin .6s linear infinite;}
@keyframes spin{to{transform:rotate(360deg)}}

/* stats row */
.stats-row{display:flex;align-items:center;gap:4px;}
.stat-card{display:flex;align-items:center;gap:6px;background:var(--bg0);border:1px solid var(--bdr);border-radius:var(--radius);padding:4px 12px 4px 10px;transition:border-color .15s;}
.stat-card:hover{border-color:var(--t2);}
.stat-val{font-size:16px;font-weight:700;color:var(--accent);line-height:1.1;}
.stat-lbl{font-size:9px;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;line-height:1.1;}
.stat-card.warn .stat-val{color:#f59e0b;}
.stat-card.warn.has-warn{border-color:rgba(245,158,11,.4);}

/* === MAIN === */
.mn{display:flex;height:calc(100vh - 82px);}

/* === SIDEBAR === */
.sb{width:280px;background:var(--bg1);border-right:1px solid var(--bdr);display:flex;flex-direction:column;flex-shrink:0;}
.sb-s{padding:10px;border-bottom:1px solid var(--bdr);position:relative;}
.sb-s svg{position:absolute;left:18px;top:50%;transform:translateY(-50%);width:14px;height:14px;color:var(--t2);pointer-events:none;}
.sb-s input{width:100%;padding:7px 10px 7px 32px;background:var(--bg0);border:1px solid var(--bdr);border-radius:var(--radius);color:var(--t1);font-size:12px;transition:border-color .15s;}
.sb-s input:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px rgba(255,153,0,.1);}
.sb-s input::placeholder{color:var(--t2);}
.tbs{display:flex;border-bottom:1px solid var(--bdr);background:var(--bg1);}
.tb{flex:1;padding:8px 4px;cursor:pointer;font-size:10px;color:var(--t2);text-align:center;border-bottom:2px solid transparent;transition:all .2s;font-weight:500;letter-spacing:.2px;}.tb:hover{color:var(--t1);background:rgba(255,255,255,.02);}.tb.a{color:var(--accent);border-bottom-color:var(--accent);}
.tby{flex:1;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--bdr) transparent;padding-bottom:24px;}.tc{display:none;}.tc.a{display:block;}
.tby::-webkit-scrollbar{width:5px;}.tby::-webkit-scrollbar-track{background:transparent;}.tby::-webkit-scrollbar-thumb{background:var(--bdr);border-radius:3px;}.tby::-webkit-scrollbar-thumb:hover{background:var(--t2);}
.rgt{font-size:10px;color:var(--accent);padding:10px 12px 4px;text-transform:uppercase;letter-spacing:.5px;font-weight:600;}
.ri{padding:6px 12px;cursor:pointer;font-size:11px;transition:all .15s;display:flex;align-items:center;gap:8px;border-left:3px solid transparent;}.ri:hover{background:rgba(255,255,255,.03);}.ri.sel{background:rgba(255,153,0,.06);border-left-color:var(--accent);}
.ri .ic{width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:transform .15s;}.ri .ic svg{width:18px;height:18px;}
.ri:hover .ic{transform:scale(1.08);}
.ri .rl{overflow:hidden;min-width:0;}.ri .rn{color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;font-size:11px;font-weight:500;}.ri .rt{font-size:9px;color:var(--t2);display:block;margin-top:1px;}
.wi{padding:8px 12px;margin:4px 8px;border-radius:var(--radius);font-size:11px;}.wi.error{background:rgba(239,68,68,.08);border-left:3px solid #ef4444;}.wi.warning{background:rgba(245,158,11,.08);border-left:3px solid #f59e0b;}.wi.info{background:rgba(59,130,246,.08);border-left:3px solid #3b82f6;}
.wi .wr{font-weight:600;}.wi .wm{color:var(--t2);margin-top:2px;}.wi .wc{color:#6b7280;font-style:italic;margin-top:2px;font-size:10px;}
.ci{display:flex;justify-content:space-between;padding:5px 12px;font-size:11px;}.ct{border-top:1px solid var(--bdr);margin-top:6px;padding-top:8px;font-weight:700;color:#10b981;}

/* === DIAGRAM === */
.dw{flex:1;position:relative;overflow:hidden;background:var(--bg0);}
.dw svg.diagram{position:absolute;top:0;left:0;}
.ctrl{position:absolute;bottom:16px;right:16px;display:flex;flex-direction:column;gap:4px;z-index:10;}
.ctrl button{width:36px;height:36px;border:1px solid var(--bdr);background:rgba(22,27,34,.9);backdrop-filter:blur(8px);color:var(--t1);border-radius:var(--radius);cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;transition:all .15s;}.ctrl button:hover{background:var(--bg2);border-color:var(--accent);color:var(--accent);}

/* legend */
.lgd{position:absolute;bottom:16px;left:16px;background:rgba(22,27,34,.92);backdrop-filter:blur(8px);border:1px solid var(--bdr);border-radius:var(--radius);font-size:10px;z-index:10;overflow:hidden;transition:all .2s;}
.lgd-hdr{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;cursor:pointer;user-select:none;transition:background .15s;}
.lgd-hdr:hover{background:rgba(255,255,255,.03);}
.lgd-hdr h4{color:var(--accent);font-size:11px;margin:0;}
.lgd-hdr .lgd-arrow{color:var(--t2);font-size:10px;transition:transform .2s;}
.lgd-hdr .lgd-arrow.open{transform:rotate(180deg);}
.lgd-body{padding:0 12px 10px;display:none;}
.lgd-body.open{display:block;}
.lr{display:flex;align-items:center;gap:5px;margin:3px 0;}.ls{width:12px;height:12px;border-radius:3px;}.ll{width:18px;height:0;border-top:2px solid;}.lld{border-top-style:dashed;}

/* === DETAIL PANEL === */
.dp{width:340px;background:var(--bg1);border-left:1px solid var(--bdr);overflow-y:auto;padding:0;flex-shrink:0;transform:translateX(100%);transition:transform .25s ease;position:absolute;right:0;top:0;bottom:0;z-index:15;scrollbar-width:thin;scrollbar-color:var(--bdr) transparent;}
.dp.vis{transform:translateX(0);}
.dp::-webkit-scrollbar{width:5px;}.dp::-webkit-scrollbar-track{background:transparent;}.dp::-webkit-scrollbar-thumb{background:var(--bdr);border-radius:3px;}
.dp-hdr{position:sticky;top:0;background:var(--bg1);border-bottom:1px solid var(--bdr);padding:14px 16px;display:flex;justify-content:space-between;align-items:flex-start;z-index:1;}
.dp .cl{cursor:pointer;color:var(--t2);font-size:14px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:6px;transition:all .15s;flex-shrink:0;border:1px solid transparent;}.dp .cl:hover{color:var(--t1);background:var(--bg2);border-color:var(--bdr);}
.dp h3{color:var(--accent);font-size:14px;margin:0;word-break:break-all;line-height:1.4;}
.dp-body{padding:16px 16px 32px;}
.dp table{width:100%;border-collapse:collapse;}.dp td{padding:5px 6px;font-size:11px;border-bottom:1px solid var(--bdr);vertical-align:top;}
.dp .lb{color:var(--t2);width:85px;font-weight:500;}.dp .vl{color:var(--t1);word-break:break-all;}
.dp .pt{font-size:11px;color:var(--t2);margin:14px 0 6px;font-weight:600;text-transform:uppercase;letter-spacing:.3px;}
.dp .pj{background:var(--bg0);border-radius:var(--radius);padding:10px;font-family:'Fira Code','Cascadia Code',monospace;font-size:10px;color:#7ee787;overflow-x:auto;max-height:360px;overflow-y:auto;white-space:pre-wrap;word-break:break-all;border:1px solid var(--bdr);}

/* === DRAG & DROP OVERLAY === */
.drop-overlay{position:fixed;inset:0;background:rgba(13,17,23,.85);backdrop-filter:blur(4px);z-index:100;display:none;align-items:center;justify-content:center;pointer-events:none;}
.drop-overlay.vis{display:flex;}
.drop-box{border:2px dashed var(--accent);border-radius:16px;padding:60px 80px;text-align:center;background:rgba(255,153,0,.04);}
.drop-box svg{width:48px;height:48px;color:var(--accent);margin-bottom:12px;}
.drop-box p{color:var(--t1);font-size:16px;font-weight:600;margin-bottom:4px;}
.drop-box span{color:var(--t2);font-size:12px;}
</style>
</head>
<body>
<div class="hdr">
<div class="hdr-top">
<div>
<h1><svg viewBox="0 0 40 40"><path d="M20 4L4 20l16 16 16-16z" fill="none" stroke="#ff9900" stroke-width="2.5"/><path d="M20 12l-8 8 8 8 8-8z" fill="#ff9900" opacity=".3"/><text x="20" y="24" text-anchor="middle" fill="#ff9900" font-size="10" font-weight="bold">CDK</text></svg> ${e(t('vizHeaderTitle'))}</h1>
<div class="si"><span class="stack-name">${e(analysis.stackName)}</span>${analysis.description ? ' \u2014 ' + e(analysis.description) : ''}</div>
</div>
<div class="hdr-right">
</div>
</div>
<div class="toolbar">
<div class="tool-group">
<span class="tsel-label">${e(t('vizTemplateLabel'))}</span>
<select class="tsel-select" id="tplSelect"><option value="">${e(t('vizCurrentTemplate'))}</option></select>
<label class="act-btn" title="${e(t('vizUploadTitle'))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>${e(t('vizUploadBtn'))}<input type="file" id="fileUpload" accept=".json,.template.json"></label>
<span class="tpl-loading" id="tplLoading">${e(t('vizLoading'))}</span>
</div>
<div class="tool-sep"></div>
<div class="tool-group stats-row">
<div class="stat-card"><div><div class="stat-val" id="stRes">${analysis.resources.length}</div><div class="stat-lbl">${e(t('vizResources'))}</div></div></div>
<div class="stat-card"><div><div class="stat-val" id="stDep">${analysis.dependencies.length}</div><div class="stat-lbl">${e(t('vizDependenciesStat'))}</div></div></div>
<div class="stat-card warn${warnings.length > 0 ? ' has-warn' : ''}"><div><div class="stat-val" id="stWarn">${warnings.length}</div><div class="stat-lbl">${e(t('vizWarnings'))}</div></div></div>
<div class="stat-card"><div><div class="stat-val" id="stCost">$${totalCost.total.toFixed(0)}${totalCost.hasUnknown ? '+' : ''}</div><div class="stat-lbl">${e(t('vizEstMonth'))}</div></div></div>
</div>
</div>
</div>

<div class="mn">
<div class="sb">
<div class="sb-s"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input id="searchBox" placeholder="${e(t('vizSearchPlaceholder'))}"></div>
<div class="tbs"><div class="tb a" data-tab="resources">${e(t('vizResourcesTab'))}</div><div class="tb" data-tab="warnings">${e(t('vizWarningsTab'))} (${warnings.length})</div><div class="tb" data-tab="costs">${e(t('vizCostsTab'))}</div></div>
<div class="tby">
<div class="tc a" id="tab-resources"><div id="resourceList"></div></div>
<div class="tc" id="tab-warnings">
${warnings.map(w => `<div class="wi ${w.severity}"><div class="wr">${e(w.resourceId)}</div><div class="wm">${e(w.message)}</div>${w.recommendation ? `<div class="wc">\u2192 ${e(w.recommendation)}</div>` : ''}</div>`).join('')}
${warnings.length === 0 ? `<div style="color:#10b981;padding:14px;">${e(t('vizNoWarnings'))}</div>` : ''}
</div>
<div class="tc" id="tab-costs">
${costEstimates.map(c => `<div class="ci"><span>${e(c.resourceId)}</span><span>${c.monthlyEstimateUSD !== null ? '$' + c.monthlyEstimateUSD.toFixed(2) : e(t('vizDependent'))}</span></div>`).join('')}
<div class="ci ct"><span>${e(t('vizTotalFixed'))}</span><span>$${totalCost.total.toFixed(2)}${e(t('vizPerMonth'))}</span></div>
${totalCost.hasUnknown ? `<div style="font-size:10px;color:#6b7280;padding:3px 10px;">${e(t('vizUsageNote'))}</div>` : ''}
</div>
</div>
</div>

<div class="dw" id="dw">
<svg class="diagram" id="diagram" xmlns="http://www.w3.org/2000/svg"></svg>
<div class="ctrl"><button id="zi" title="${e(t('vizZoomIn'))}">+</button><button id="zo" title="${e(t('vizZoomOut'))}">\u2212</button><button id="zf" title="${e(t('vizFit'))}">\u229E</button></div>
<div class="lgd" id="legend">
<div class="lgd-hdr" id="lgdToggle">
<h4>${e(t('vizLegend'))}</h4>
<span class="lgd-arrow" id="lgdArrow">\u25BC</span>
</div>
<div class="lgd-body" id="lgdBody">
<div class="lr"><div class="ls" style="background:var(--c-compute)"></div>${e(t('vizCompute'))}</div>
<div class="lr"><div class="ls" style="background:var(--c-storage)"></div>${e(t('vizStorage'))}</div>
<div class="lr"><div class="ls" style="background:var(--c-db)"></div>${e(t('vizDatabase'))}</div>
<div class="lr"><div class="ls" style="background:var(--c-net)"></div>${e(t('vizNetworking'))}</div>
<div class="lr"><div class="ls" style="background:var(--c-sec)"></div>${e(t('vizSecurity'))}</div>
<div class="lr"><div class="ls" style="background:var(--c-integ)"></div>${e(t('vizIntegration'))}</div>
<div style="margin-top:6px"></div>
<div class="lr"><div class="ll" style="border-color:#ef4444"></div>${e(t('vizExplicitDep'))}</div>
<div class="lr"><div class="ll lld" style="border-color:#58a6ff"></div>${e(t('vizImplicitRef'))}</div>
<div style="margin-top:6px"></div>
<div class="lr"><div style="width:12px;height:12px;border:2px dashed #8C4FFF;border-radius:2px;"></div>${e(t('vizVpcBoundary'))}</div>
<div class="lr"><div style="width:12px;height:12px;border:1.5px solid rgba(63,134,36,.5);border-radius:2px;background:rgba(63,134,36,.1)"></div>${e(t('vizPublicSubnet'))}</div>
<div class="lr"><div style="width:12px;height:12px;border:1.5px solid rgba(59,72,204,.5);border-radius:2px;background:rgba(59,72,204,.1)"></div>${e(t('vizPrivateSubnet'))}</div>
</div>
</div>
</div>

<div class="dp" id="dp">
<div class="dp-hdr">
<h3 id="dpT"></h3>
<span class="cl" id="dpCl">\u2715</span>
</div>
<div class="dp-body">
<table id="dpTb"></table>
<div class="pt">${e(t('vizProperties'))}</div>
<div class="pj" id="dpP"></div>
</div>
</div>
</div>

<script>
// ═══════════ UTILS ═══════════
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');}

// ═══════════ DATA ═══════════
const NODES=${JSON.stringify(nodes)};
const EDGES=${JSON.stringify(edges)};
const WARNS=${JSON.stringify(warnings)};
const I18N=${JSON.stringify({
  type: t('vizType'), service: t('vizService'), resource: t('vizResource'),
  deletionPolicy: t('vizDeletionPolicy'), dependsOn: t('vizDependsOn'),
  dependedBy: t('vizDependedBy'), warning: t('vizWarning'),
  loadFailed: t('vizLoadFailed'), loadError: t('vizLoadError'),
  failedToLoadTemplates: t('vizFailedToLoadTemplates'),
  zPub: t('vizZonePublicSubnets'), zPriv: t('vizZonePrivateSubnets'),
  zSg: t('vizZoneSecurityGroups'), zNet: t('vizZoneVpcNetworking'),
  zVpc: t('vizZoneVpc'), zSls: t('vizZoneServerless'), zMgmt: t('vizZoneIamManagement'),
  uploadInvalid: t('vizUploadInvalid'), uploadParseFailed: t('vizUploadParseFailed'),
  securityGroups: 'Security Groups', iamRoles: 'IAM Roles',
})};

// ═══════════ ICONS & COLORS ═══════════
const CAT={Compute:'#ED7100',Containers:'#ED7100',Storage:'#3F8624',Database:'#3B48CC',Networking:'#8C4FFF',Security:'#DD344C',Integration:'#E7157B',Management:'#E7157B',DevTools:'#C925D1',General:'#545b64'};
const SVC2CAT={EC2:'Compute',Lambda:'Compute',ECS:'Containers',EKS:'Containers',S3:'Storage',EFS:'Storage',RDS:'Database',DynamoDB:'Database',ElastiCache:'Database',ElasticLoadBalancingV2:'Networking',CloudFront:'Networking',Route53:'Networking',ApiGateway:'Networking',ApiGatewayV2:'Networking',IAM:'Security',KMS:'Security',WAFv2:'Security',Cognito:'Security',SecretsManager:'Security',SNS:'Integration',SQS:'Integration',StepFunctions:'Integration',EventBridge:'Integration',Events:'Integration',CloudWatch:'Management',Logs:'Management',CloudFormation:'Management',SSM:'Management',CodePipeline:'DevTools',CodeBuild:'DevTools'};
function getColor(svc){return CAT[SVC2CAT[svc]]||CAT.General;}

// AWS icon URL mapping: service name -> icon path
const ICON_URL={
EC2:'/icons/Compute/EC2.svg',
Lambda:'/icons/Compute/Lambda.svg',
ECS:'/icons/Containers/Elastic-Container-Service.svg',
EKS:'/icons/Containers/Elastic-Kubernetes-Service.svg',
S3:'/icons/Storage/Simple-Storage-Service.svg',
EFS:'/icons/Storage/EFS.svg',
RDS:'/icons/Database/RDS.svg',
DynamoDB:'/icons/Database/DynamoDB.svg',
ElastiCache:'/icons/Database/ElastiCache.svg',
Aurora:'/icons/Database/Aurora.svg',
ElasticLoadBalancingV2:'/icons/Networking-Content-Delivery/Elastic-Load-Balancing.svg',
CloudFront:'/icons/Networking-Content-Delivery/CloudFront.svg',
Route53:'/icons/Networking-Content-Delivery/Route-53.svg',
ApiGateway:'/icons/App-Integration/API-Gateway.svg',
ApiGatewayV2:'/icons/App-Integration/API-Gateway.svg',
IAM:'/icons/Security-Identity-Compliance/Identity-and-Access-Management.svg',
KMS:'/icons/Security-Identity-Compliance/Key-Management-Service.svg',
WAFv2:'/icons/Security-Identity-Compliance/WAF.svg',
Cognito:'/icons/Security-Identity-Compliance/Cognito.svg',
SecretsManager:'/icons/Security-Identity-Compliance/Secrets-Manager.svg',
CertificateManager:'/icons/Security-Identity-Compliance/Certificate-Manager.svg',
SNS:'/icons/App-Integration/Simple-Notification-Service.svg',
SQS:'/icons/App-Integration/Simple-Queue-Service.svg',
StepFunctions:'/icons/App-Integration/Step-Functions.svg',
EventBridge:'/icons/App-Integration/EventBridge.svg',
Events:'/icons/App-Integration/EventBridge.svg',
CloudWatch:'/icons/Management-Governance/CloudWatch.svg',
Logs:'/icons/Management-Governance/CloudWatch.svg',
CloudFormation:'/icons/Management-Governance/CloudFormation.svg',
SSM:'/icons/Management-Governance/Systems-Manager.svg',
CodePipeline:'/icons/Developer-Tools/CodePipeline.svg',
CodeBuild:'/icons/Developer-Tools/CodeBuild.svg',
VPC:'/icons/Networking-Content-Delivery/Virtual-Private-Cloud.svg',
Fargate:'/icons/Compute/Fargate.svg',
};
function iconUrlOf(n){return ICON_URL[n.resourceType]||ICON_URL[n.service]||null;}

// Types hidden from diagram (rendered as boundaries or metadata)
const BOUNDARY_TYPES=new Set(['AWS::EC2::VPC','AWS::EC2::Subnet']);
const METADATA_SERVICES=new Set(['SecurityGroup','IAM']);
function isMetadataNode(n){
  if(n.service==='EC2'&&n.resourceType==='SecurityGroup')return true;
  if(n.service==='IAM')return true;
  return false;
}
function isBoundaryNode(n){return BOUNDARY_TYPES.has(n.type);}

// Infrastructure plumbing — NOT shown as diagram icons, visible in sidebar / detail only.
// Architecture diagrams show "what the system does", not low-level wiring.
const DETAIL_TYPES=new Set([
  // VPC wiring
  'AWS::EC2::EIP','AWS::EC2::NatGateway','AWS::EC2::InternetGateway',
  'AWS::EC2::VPCGatewayAttachment','AWS::EC2::Route','AWS::EC2::RouteTable',
  'AWS::EC2::SubnetRouteTableAssociation','AWS::EC2::SubnetCIDRBlock',
  'AWS::EC2::NetworkInterface','AWS::EC2::FlowLog','AWS::EC2::VPCEndpoint',
  'AWS::EC2::DHCPOptions','AWS::EC2::VPCDHCPOptionsAssociation',
  // Security Group rules (SG itself is already metadata)
  'AWS::EC2::SecurityGroupIngress','AWS::EC2::SecurityGroupEgress',
  // ELB details
  'AWS::ElasticLoadBalancingV2::Listener','AWS::ElasticLoadBalancingV2::ListenerRule',
  'AWS::ElasticLoadBalancingV2::TargetGroup',
  // API Gateway details (RestApi / HttpApi are architecture; methods, stages etc are not)
  'AWS::ApiGateway::Resource','AWS::ApiGateway::Method','AWS::ApiGateway::Deployment',
  'AWS::ApiGateway::Stage','AWS::ApiGateway::Account','AWS::ApiGateway::DomainName',
  'AWS::ApiGateway::BasePathMapping','AWS::ApiGateway::RequestValidator',
  'AWS::ApiGateway::Model','AWS::ApiGateway::GatewayResponse',
  'AWS::ApiGateway::UsagePlan','AWS::ApiGateway::UsagePlanKey','AWS::ApiGateway::ApiKey',
  'AWS::ApiGatewayV2::Stage','AWS::ApiGatewayV2::Deployment','AWS::ApiGatewayV2::Route',
  'AWS::ApiGatewayV2::Integration','AWS::ApiGatewayV2::Authorizer',
  'AWS::ApiGatewayV2::DomainName','AWS::ApiGatewayV2::ApiMapping',
  // Lambda details (Function is architecture; permissions, layers etc are not)
  'AWS::Lambda::Permission','AWS::Lambda::EventSourceMapping','AWS::Lambda::LayerVersion',
  'AWS::Lambda::LayerVersionPermission','AWS::Lambda::Alias','AWS::Lambda::Version',
  'AWS::Lambda::EventInvokeConfig',
  // Logs / Monitoring plumbing
  'AWS::Logs::LogGroup','AWS::Logs::SubscriptionFilter','AWS::Logs::MetricFilter',
  'AWS::CloudWatch::Alarm','AWS::CloudWatch::CompositeAlarm',
  // RDS details (DBInstance/DBCluster are architecture)
  'AWS::RDS::DBSubnetGroup','AWS::RDS::DBParameterGroup','AWS::RDS::DBClusterParameterGroup',
  'AWS::RDS::OptionGroup','AWS::RDS::EventSubscription',
  // S3 details (Bucket is architecture)
  'AWS::S3::BucketPolicy',
  // CloudFront details (Distribution is architecture)
  'AWS::CloudFront::OriginAccessControl','AWS::CloudFront::OriginAccessIdentity',
  'AWS::CloudFront::CachePolicy','AWS::CloudFront::ResponseHeadersPolicy',
  'AWS::CloudFront::Function','AWS::CloudFront::OriginRequestPolicy',
  // ECS details (Service/Cluster are architecture)
  'AWS::ECS::TaskDefinition','AWS::ECS::TaskSet',
  // Auto Scaling targets & policies
  'AWS::ApplicationAutoScaling::ScalableTarget','AWS::ApplicationAutoScaling::ScalingPolicy',
  'AWS::AutoScaling::LaunchConfiguration','AWS::AutoScaling::LifecycleHook',
  'AWS::AutoScaling::ScalingPolicy',
  // CloudFormation internals
  'AWS::CloudFormation::WaitCondition','AWS::CloudFormation::WaitConditionHandle',
  'AWS::CloudFormation::CustomResource','AWS::CDK::Metadata',
  // Route53 details (HostedZone is architecture)
  'AWS::Route53::RecordSet','AWS::Route53::RecordSetGroup',
  // KMS / SSM details
  'AWS::KMS::Alias','AWS::SSM::Parameter',
  // SecretsManager details (Secret is architecture)
  'AWS::SecretsManager::SecretTargetAttachment','AWS::SecretsManager::ResourcePolicy',
  'AWS::SecretsManager::RotationSchedule',
  // SNS / SQS details
  'AWS::SNS::Subscription','AWS::SQS::QueuePolicy',
  // WAF details (WebACL is architecture)
  'AWS::WAFv2::IPSet','AWS::WAFv2::RuleGroup','AWS::WAFv2::WebACLAssociation',
  // Cognito details (UserPool is architecture)
  'AWS::Cognito::UserPoolClient','AWS::Cognito::UserPoolDomain',
  'AWS::Cognito::IdentityPoolRoleAttachment',
  // Events details
  'AWS::Events::EventBusPolicy',
]);
function isDetailType(n){return DETAIL_TYPES.has(n.type)||n.type.startsWith('Custom::');}

// ═══════════ CLASSIFY INTO ARCHITECTURE ZONES ═══════════
function classify(){
  const byId={};NODES.forEach(n=>{byId[n.id]=n;});
  const depsOf={};EDGES.forEach(e=>{if(!depsOf[e.source])depsOf[e.source]=[];depsOf[e.source].push(e.target);});

  // Identify public / private subnets
  const pubSub=new Set(),privSub=new Set();
  NODES.forEach(n=>{
    if(n.type!=='AWS::EC2::Subnet')return;
    if(n.id.toLowerCase().includes('public')||(n.properties&&n.properties.MapPublicIpOnLaunch===true))pubSub.add(n.id);
    else privSub.add(n.id);
  });
  const vpcIds=new Set(NODES.filter(n=>n.type==='AWS::EC2::VPC').map(n=>n.id));
  function refs(nid,set){return(depsOf[nid]||[]).some(t=>set.has(t));}

  const groups={};
  function assign(n,zone){if(!groups[zone])groups[zone]=[];groups[zone].push(n);}

  NODES.forEach(n=>{
    const k=n.service+'::'+n.resourceType;
    if(n.type==='AWS::EC2::VPC'){assign(n,'vpc-box');return;}
    if(n.type==='AWS::EC2::Subnet'){assign(n,'subnet-meta');return;}
    if(k==='EC2::SecurityGroup'){assign(n,'sg-meta');return;}
    if(n.service==='IAM'){assign(n,'iam-meta');return;}
    if(isDetailType(n)){assign(n,'detail');return;}
    if(n.service==='ElasticLoadBalancingV2'){assign(n,'pub');return;}
    if(refs(n.id,pubSub)){assign(n,'pub');return;}
    if(refs(n.id,privSub)){assign(n,'priv');return;}
    if(n.service==='RDS'){assign(n,'priv');return;}
    if(n.service==='ECS'||n.service==='EKS'){assign(n,'priv');return;}
    if(refs(n.id,vpcIds)){assign(n,'vpc-net');return;}
    if(['Logs','CloudWatch','CloudFormation','SSM'].includes(n.service)){assign(n,'mgmt');return;}
    assign(n,'sls');
  });
  return groups;
}
const GROUPS=classify();

// ═══════════ ARCHITECTURE DIAGRAM LAYOUT ═══════════
const P=20, IW=48, IH=48, CW=130, CH=88, ZGAP=18, OP=36;

function gridLayout(nodes,maxCols){
  if(!nodes||!nodes.length)return{w:0,h:0,items:[]};
  const cols=Math.min(nodes.length,maxCols||6);
  const rows=Math.ceil(nodes.length/cols);
  const items=nodes.map((n,i)=>({id:n.id,lx:P+((i%cols))*CW+CW/2, ly:P+26+(Math.floor(i/cols))*CH+CH/2}));
  return{w:P*2+cols*CW, h:P+26+rows*CH+P, items};
}

function buildLayout(){
  const vpcZones=[
    {key:'pub',label:'Public Subnets',fill:'rgba(63,134,36,0.07)',stroke:'rgba(63,134,36,0.4)',lc:'#3F8624'},
    {key:'priv',label:'Private Subnets',fill:'rgba(59,72,204,0.07)',stroke:'rgba(59,72,204,0.4)',lc:'#3B48CC'},
    {key:'vpc-net',label:'VPC Networking',fill:'rgba(140,79,255,0.05)',stroke:'rgba(140,79,255,0.3)',lc:'#8C4FFF'},
  ];
  const extZones=[
    {key:'sls',label:'Serverless / Global Services',fill:'rgba(237,113,0,0.05)',stroke:'rgba(237,113,0,0.3)',lc:'#ED7100'},
    {key:'mgmt',label:'Management / Monitoring',fill:'rgba(231,21,123,0.04)',stroke:'rgba(231,21,123,0.25)',lc:'#E7157B'},
  ];

  const hasVpc=!!(GROUPS['vpc-box']||GROUPS['pub']||GROUPS['priv']||GROUPS['vpc-net']);
  const vpcCidr=(GROUPS['vpc-box']&&GROUPS['vpc-box'][0]&&GROUPS['vpc-box'][0].properties)?GROUPS['vpc-box'][0].properties.CidrBlock||'':'';

  // Grid each zone
  const grids={};
  [...vpcZones,...extZones].forEach(z=>{grids[z.key]=gridLayout(GROUPS[z.key],6);});

  // Compute content widths
  const allW=[...vpcZones,...extZones].map(z=>grids[z.key].w).filter(w=>w>0);
  const innerW=Math.max(520,...allW);

  // Stack VPC zones
  let vpcH=0;
  const vpcRects=[];
  if(hasVpc){
    let vy=P+30;
    vpcZones.forEach(z=>{
      const g=grids[z.key];if(!g.items.length)return;
      vpcRects.push({...z,rx:P,ry:vy,rw:innerW-P*2,rh:g.h,grid:g});
      g.items.forEach(it=>{it.vx=P+it.lx;it.vy=vy+it.ly;});
      vy+=g.h+ZGAP;
    });
    vpcH=vy-ZGAP+P;
  }

  const vpcBox=hasVpc?{x:OP,y:OP+74,w:innerW+OP,h:Math.max(vpcH,100)}:null;

  // Group subnets by zone for rendering inside zone rects
  const subnetsByZone={};
  if(GROUPS['subnet-meta']){
    GROUPS['subnet-meta'].forEach(sn=>{
      const isPub=sn.id.toLowerCase().includes('public')||(sn.properties&&sn.properties.MapPublicIpOnLaunch===true);
      const tags=(sn.properties&&sn.properties.Tags)||[];
      const typeTag=tags.find(t=>t.Key==='aws-cdk:subnet-type');
      let zk='priv';
      if(isPub||( typeTag&&typeTag.Value==='Public'))zk='pub';
      else if(typeTag&&(typeTag.Value==='Isolated'||typeTag.Value==='Private'))zk='priv';
      if(!subnetsByZone[zk])subnetsByZone[zk]=[];
      subnetsByZone[zk].push(sn);
    });
  }

  // Stack ext zones below VPC
  let ey=vpcBox?(vpcBox.y+vpcBox.h+ZGAP*2):(OP+74);
  const extRects=[];
  extZones.forEach(z=>{
    const g=grids[z.key];if(!g.items.length)return;
    extRects.push({...z,rx:OP,ry:ey,rw:innerW+OP,rh:g.h,grid:g});
    g.items.forEach(it=>{it.ax=OP+it.lx;it.ay=ey+it.ly;});
    ey+=g.h+ZGAP;
  });

  const totalW=innerW+OP*3;
  const totalH=ey+OP;

  // Absolute positions
  const pos={};
  vpcRects.forEach(zr=>{zr.grid.items.forEach(it=>{pos[it.id]={x:vpcBox.x+it.vx,y:vpcBox.y+it.vy};});});
  extRects.forEach(zr=>{zr.grid.items.forEach(it=>{pos[it.id]={x:it.ax,y:it.ay};});});
  if(GROUPS['vpc-box'])GROUPS['vpc-box'].forEach(n=>{pos[n.id]={x:vpcBox?vpcBox.x+28:OP+28,y:vpcBox?vpcBox.y+14:OP+88,hidden:true};});
  // Hide metadata nodes (subnets, SGs, IAM) and detail/plumbing resources
  ['subnet-meta','sg-meta','iam-meta','detail'].forEach(zk=>{
    if(GROUPS[zk])GROUPS[zk].forEach(n=>{pos[n.id]={x:0,y:0,hidden:true};});
  });

  return{pos,vpcBox,vpcRects,extRects,totalW,totalH,vpcCidr,subnetsByZone};
}
const LO=buildLayout();

// ═══════════ SVG RENDERING ═══════════
const dw=document.getElementById('dw');
const svg=document.getElementById('diagram');
const NS='http://www.w3.org/2000/svg';
svg.setAttribute('viewBox','0 0 '+LO.totalW+' '+LO.totalH);
svg.setAttribute('width',String(LO.totalW));svg.setAttribute('height',String(LO.totalH));
svg.style.width=LO.totalW+'px';svg.style.height=LO.totalH+'px';

// Defs
const defs=document.createElementNS(NS,'defs');
[['ar0','#ef4444'],['ar1','#58a6ff']].forEach(([id,col])=>{
  const m=document.createElementNS(NS,'marker');
  m.setAttribute('id',id);m.setAttribute('viewBox','0 0 10 10');m.setAttribute('refX','9');m.setAttribute('refY','5');
  m.setAttribute('markerWidth','7');m.setAttribute('markerHeight','7');m.setAttribute('orient','auto-start-reverse');
  const p=document.createElementNS(NS,'path');p.setAttribute('d','M0 1L10 5L0 9z');p.setAttribute('fill',col);
  m.appendChild(p);defs.appendChild(m);
});
const flt=document.createElementNS(NS,'filter');flt.setAttribute('id','shd');flt.setAttribute('x','-20%');flt.setAttribute('y','-20%');flt.setAttribute('width','140%');flt.setAttribute('height','140%');
const dsh=document.createElementNS(NS,'feDropShadow');dsh.setAttribute('dx','0');dsh.setAttribute('dy','2');dsh.setAttribute('stdDeviation','3');dsh.setAttribute('flood-color','rgba(0,0,0,0.5)');
flt.appendChild(dsh);defs.appendChild(flt);svg.appendChild(defs);

function svgRect(x,y,w,h,rx,fill,stroke,sw,dash){const r=document.createElementNS(NS,'rect');r.setAttribute('x',String(x));r.setAttribute('y',String(y));r.setAttribute('width',String(w));r.setAttribute('height',String(h));r.setAttribute('rx',String(rx));r.setAttribute('fill',fill);r.setAttribute('stroke',stroke);r.setAttribute('stroke-width',String(sw));if(dash)r.setAttribute('stroke-dasharray',dash);svg.appendChild(r);return r;}
function svgText(x,y,text,fill,size,weight,anchor){const t=document.createElementNS(NS,'text');t.setAttribute('x',String(x));t.setAttribute('y',String(y));t.setAttribute('fill',fill);t.setAttribute('font-size',String(size));if(weight)t.setAttribute('font-weight',weight);if(anchor)t.setAttribute('text-anchor',anchor);t.textContent=text;svg.appendChild(t);return t;}

// ── AWS Cloud boundary ──
svgRect(8,8,LO.totalW-16,LO.totalH-16,14,'none','#545b64',2,'8 4');
svgRect(20,14,136,24,4,'#0d1117','none',0,null);
svgText(28,31,'\u2601 AWS Cloud','#545b64',13,'700',null);
svgText(20,54,'Region','#545b64',11,null,null);

// ── Internet ──
const ix=LO.totalW/2;
// Globe icon
const inetG=document.createElementNS(NS,'g');inetG.setAttribute('transform','translate('+(ix-16)+','+(OP+8)+')');
const inetCirc=document.createElementNS(NS,'circle');inetCirc.setAttribute('cx','16');inetCirc.setAttribute('cy','16');inetCirc.setAttribute('r','16');inetCirc.setAttribute('fill','rgba(140,79,255,0.10)');inetCirc.setAttribute('stroke','#8b949e');inetCirc.setAttribute('stroke-width','1.5');inetG.appendChild(inetCirc);
const inetIco=document.createElementNS(NS,'text');inetIco.setAttribute('x','16');inetIco.setAttribute('y','22');inetIco.setAttribute('text-anchor','middle');inetIco.setAttribute('fill','#c9d1d9');inetIco.setAttribute('font-size','18');inetIco.textContent='\uD83C\uDF10';inetG.appendChild(inetIco);
svg.appendChild(inetG);
svgText(ix,OP+48,'Internet / Users','#c9d1d9',12,'600','middle');
if(LO.vpcBox){
  const ap=document.createElementNS(NS,'path');
  const arrowY1=OP+54,arrowY2=LO.vpcBox.y-4;
  ap.setAttribute('d','M'+ix+','+arrowY1+' L'+ix+','+arrowY2);
  ap.setAttribute('stroke','#8b949e');ap.setAttribute('stroke-width','2');ap.setAttribute('stroke-dasharray','6 4');
  ap.setAttribute('marker-end','url(#ar1)');ap.setAttribute('fill','none');svg.appendChild(ap);
  // Left/right arrows for bidirectional
  const ap2=document.createElementNS(NS,'path');
  ap2.setAttribute('d','M'+(ix-6)+','+arrowY2+' L'+(ix-6)+','+arrowY1);
  ap2.setAttribute('stroke','#8b949e');ap2.setAttribute('stroke-width','1.2');ap2.setAttribute('stroke-dasharray','4 3');
  ap2.setAttribute('marker-end','url(#ar1)');ap2.setAttribute('fill','none');ap2.setAttribute('opacity','0.5');svg.appendChild(ap2);
}

// ── VPC ──
if(LO.vpcBox){
  const v=LO.vpcBox;
  const vpcR=svgRect(v.x,v.y,v.w,v.h,12,'rgba(140,79,255,0.025)','#8C4FFF',2,'10 4');
  svgRect(v.x+8,v.y-10,220,24,4,'#0d1117','none',0,null);
  const vpcLbl=svgText(v.x+16,v.y+7,'VPC'+(LO.vpcCidr?' ('+LO.vpcCidr+')':''),'#8C4FFF',12,'700',null);
  // VPC click handler
  const vpcId=GROUPS['vpc-box']&&GROUPS['vpc-box'][0]?GROUPS['vpc-box'][0].id:null;
  if(vpcId){vpcLbl.style.cursor='pointer';vpcLbl.setAttribute('data-vpc-click','1');vpcLbl.addEventListener('click',ev=>{ev.stopPropagation();selectNode(vpcId);});vpcR.style.cursor='pointer';vpcR.setAttribute('data-vpc-click','1');vpcR.addEventListener('click',ev=>{ev.stopPropagation();selectNode(vpcId);});}
  // Inner zones
  LO.vpcRects.forEach(zr=>{
    svgRect(v.x+zr.rx,v.y+zr.ry,zr.rw,zr.rh,8,zr.fill,zr.stroke,1.5,null);
    svgText(v.x+zr.rx+10,v.y+zr.ry+16,zr.label,zr.lc,11,'600',null);
    // Render subnet badges inside this zone (wrapping into rows)
    const zoneSubs=LO.subnetsByZone[zr.key];
    if(zoneSubs&&zoneSubs.length){
      const badgeH=18,badgeGap=5,badgePadX=8,maxBadgeW=zr.rw-20;
      let rowX=0,rowY=0;
      zoneSubs.forEach(sn=>{
        const cidr=(sn.properties&&sn.properties.CidrBlock)?sn.properties.CidrBlock:'';
        const tags=(sn.properties&&sn.properties.Tags)||[];
        const nameTag=tags.find(t=>t.Key==='aws-cdk:subnet-name'||t.Key==='Name');
        const shortName=nameTag?nameTag.Value:sn.id;
        const lbl=shortName.length>14?shortName.substring(0,12)+'\u2026':shortName;
        const dispText=lbl+(cidr?' '+cidr:'');
        const tw=Math.min(Math.max(90,dispText.length*6+badgePadX*2),maxBadgeW);
        if(rowX+tw>maxBadgeW&&rowX>0){rowX=0;rowY+=badgeH+3;}
        const bx=v.x+zr.rx+10+rowX,by=v.y+zr.ry+4+rowY;
        const snG=document.createElementNS(NS,'g');snG.style.cursor='pointer';
        const snBg=document.createElementNS(NS,'rect');snBg.setAttribute('x',String(bx));snBg.setAttribute('y',String(by));snBg.setAttribute('width',String(tw));snBg.setAttribute('height',String(badgeH));snBg.setAttribute('rx','4');snBg.setAttribute('fill','rgba(255,255,255,0.06)');snBg.setAttribute('stroke',zr.stroke);snBg.setAttribute('stroke-width','1');snG.appendChild(snBg);
        const snT=document.createElementNS(NS,'text');snT.setAttribute('x',String(bx+badgePadX));snT.setAttribute('y',String(by+13));snT.setAttribute('fill',zr.lc);snT.setAttribute('font-size','9');snT.textContent=dispText;snG.appendChild(snT);
        snG.addEventListener('click',ev=>{ev.stopPropagation();selectNode(sn.id);});
        svg.appendChild(snG);
        rowX+=tw+badgeGap;
      });
    }
  });
}

// ── Ext zones ──
LO.extRects.forEach(zr=>{
  svgRect(zr.rx,zr.ry,zr.rw,zr.rh,8,zr.fill,zr.stroke,1.5,null);
  svgText(zr.rx+10,zr.ry+16,zr.label,zr.lc,11,'600',null);
});

// ── Edges ──
const edgeEls=[];
EDGES.forEach(e=>{
  const s=LO.pos[e.source],t=LO.pos[e.target];
  if(!s||!t||s.hidden||t.hidden)return;
  const isEx=e.type==='explicit';
  const p=document.createElementNS(NS,'path');
  const dx=t.x-s.x,dy=t.y-s.y;
  let sx=s.x,sy=s.y,tx=t.x,ty=t.y;
  if(Math.abs(dy)>Math.abs(dx)){sy+=dy>0?IH/2+8:-(IH/2+8);ty+=dy>0?-(IH/2+8):IH/2+8;}
  else{sx+=dx>0?IW/2+8:-(IW/2+8);tx+=dx>0?-(IW/2+8):IW/2+8;}
  const mx=(sx+tx)/2,my=(sy+ty)/2;
  if(Math.abs(dy)>Math.abs(dx))p.setAttribute('d','M'+sx+','+sy+' C'+sx+','+my+' '+tx+','+my+' '+tx+','+ty);
  else p.setAttribute('d','M'+sx+','+sy+' C'+mx+','+sy+' '+mx+','+ty+' '+tx+','+ty);
  p.setAttribute('fill','none');p.setAttribute('stroke',isEx?'#ef4444':'#58a6ff');
  p.setAttribute('stroke-width',isEx?'1.8':'1.2');p.setAttribute('marker-end',isEx?'url(#ar0)':'url(#ar1)');
  if(!isEx)p.setAttribute('stroke-dasharray','5 3');
  p.setAttribute('opacity','0.35');p.dataset.source=e.source;p.dataset.target=e.target;
  svg.appendChild(p);edgeEls.push(p);
});

// ── Nodes ──
const nodeEls={};
Object.entries(LO.pos).forEach(([id,pos])=>{
  if(pos.hidden)return;
  const n=NODES.find(x=>x.id===id);if(!n)return;
  const c=getColor(n.service);
  const g=document.createElementNS(NS,'g');
  g.setAttribute('data-id',id);
  g.setAttribute('transform','translate('+(pos.x-IW/2)+','+(pos.y-IH/2)+')');
  g.style.cursor='pointer';
  const bg=document.createElementNS(NS,'rect');
  bg.setAttribute('x','0');bg.setAttribute('y','0');bg.setAttribute('width',String(IW));bg.setAttribute('height',String(IH));bg.setAttribute('rx','8');
  bg.setAttribute('fill','#1c2128');bg.setAttribute('filter','url(#shd)');bg.setAttribute('opacity','0.95');g.appendChild(bg);
  const iurl=iconUrlOf(n);
  if(iurl){
    const img=document.createElementNS(NS,'image');
    img.setAttribute('href',iurl);img.setAttribute('x','8');img.setAttribute('y','4');img.setAttribute('width',String(IW-16));img.setAttribute('height',String(IH-16));
    img.setAttribute('preserveAspectRatio','xMidYMid meet');g.appendChild(img);
  }else{
    const ft=document.createElementNS(NS,'text');ft.setAttribute('x',String(IW/2));ft.setAttribute('y',String(IH/2+4));ft.setAttribute('text-anchor','middle');ft.setAttribute('fill',c);ft.setAttribute('font-size','10');ft.setAttribute('font-weight','bold');ft.textContent=n.service;g.appendChild(ft);
  }
  const nm=document.createElementNS(NS,'text');
  nm.setAttribute('x',String(IW/2));nm.setAttribute('y',String(IH+13));nm.setAttribute('text-anchor','middle');nm.setAttribute('fill','#e6edf3');nm.setAttribute('font-size','10');nm.setAttribute('font-weight','600');
  const svcLbl=n.service;nm.textContent=svcLbl.length>16?svcLbl.substring(0,14)+'\u2026':svcLbl;g.appendChild(nm);
  const tl=document.createElementNS(NS,'text');
  tl.setAttribute('x',String(IW/2));tl.setAttribute('y',String(IH+24));tl.setAttribute('text-anchor','middle');tl.setAttribute('fill','#8b949e');tl.setAttribute('font-size','8');
  const rid=n.id;tl.textContent=rid.length>18?rid.substring(0,16)+'\u2026':rid;g.appendChild(tl);
  svg.appendChild(g);
  nodeEls[id]={g,bg,bd:bg};
  g.addEventListener('click',ev=>{ev.stopPropagation();selectNode(id);});
});

// ═══════════ INTERACTION ═══════════
let sel=null,panX=0,panY=0,zoom=1,isPan=false,lm={x:0,y:0};
function applyTx(){svg.style.transform='translate('+panX+'px,'+panY+'px) scale('+zoom+')';svg.style.transformOrigin='0 0';}
function hlEdges(id,on){edgeEls.forEach(p=>{if(p.dataset.source===id||p.dataset.target===id){p.setAttribute('opacity',on?'1':'0.35');p.setAttribute('stroke-width',on?'3':(p.getAttribute('stroke')==='#ef4444'?'1.8':'1.2'));}});}
function desel(){
  if(sel&&nodeEls[sel]){nodeEls[sel].bd.setAttribute('stroke-width','0');nodeEls[sel].bd.setAttribute('stroke','#fff');hlEdges(sel,false);}
  sel=null;
  Object.values(nodeEls).forEach(ne=>{ne.bg.setAttribute('opacity','0.95');});
  document.getElementById('dp').classList.remove('vis');
  sidebarBuild(document.getElementById('searchBox').value.toLowerCase());
}
function selectNode(id){
  if(sel&&nodeEls[sel]){nodeEls[sel].bd.setAttribute('stroke-width','0');nodeEls[sel].bd.setAttribute('stroke','#fff');hlEdges(sel,false);}
  sel=id;const ne=nodeEls[id];
  if(ne){ne.bd.setAttribute('stroke-width','3');ne.bd.setAttribute('stroke','#ff9900');hlEdges(id,true);
  Object.entries(nodeEls).forEach(([nid,nel])=>{
    const con=EDGES.some(e=>(e.source===id&&e.target===nid)||(e.target===id&&e.source===nid));
    nel.bg.setAttribute('opacity',(nid===id||con)?'0.95':'0.25');
  });}
  sidebarBuild(document.getElementById('searchBox').value.toLowerCase());
  const n=NODES.find(x=>x.id===id);if(!n)return;
  document.getElementById('dp').classList.add('vis');document.getElementById('dpT').textContent=n.service+': '+n.resourceType;
  let h='<tr><td class="lb">Logical ID</td><td class="vl">'+esc(n.id)+'</td></tr><tr><td class="lb">'+I18N.type+'</td><td class="vl">'+esc(n.type)+'</td></tr><tr><td class="lb">'+I18N.service+'</td><td class="vl">'+esc(n.service)+'</td></tr><tr><td class="lb">'+I18N.resource+'</td><td class="vl">'+esc(n.resourceType)+'</td></tr><tr><td class="lb">'+I18N.deletionPolicy+'</td><td class="vl">'+esc(n.deletionPolicy)+'</td></tr>';
  const depOn=EDGES.filter(x=>x.source===id),depBy=EDGES.filter(x=>x.target===id);
  if(depOn.length)h+='<tr><td class="lb">'+I18N.dependsOn+'</td><td class="vl">'+depOn.map(d=>esc(d.target)).join(', ')+'</td></tr>';
  if(depBy.length)h+='<tr><td class="lb">'+I18N.dependedBy+'</td><td class="vl">'+depBy.map(d=>esc(d.source)).join(', ')+'</td></tr>';
  const nw=WARNS.filter(w=>w.resourceId===id);
  if(nw.length)h+='<tr><td class="lb" style="color:#ef4444">'+I18N.warning+'</td><td class="vl" style="color:#ef4444">'+nw.map(w=>esc(w.message)).join('<br>')+'</td></tr>';
  // Security Groups associated with this resource
  const allEdges=[...EDGES.filter(x=>x.source===id),...EDGES.filter(x=>x.target===id)];
  const sgNodes=allEdges.map(e=>e.source===id?e.target:e.source).filter(nid=>{const nn=NODES.find(x=>x.id===nid);return nn&&nn.service==='EC2'&&nn.resourceType==='SecurityGroup';});
  if(sgNodes.length){
    const sgInfo=sgNodes.map(sid=>{const sn=NODES.find(x=>x.id===sid);return sn?esc(sn.id)+(sn.properties&&sn.properties.GroupDescription?' ('+esc(String(sn.properties.GroupDescription))+')':''):'';}).join('<br>');
    h+='<tr><td class="lb" style="color:#DD344C">'+I18N.securityGroups+'</td><td class="vl">'+sgInfo+'</td></tr>';
  }
  // IAM Roles associated with this resource
  const iamNodes=allEdges.map(e=>e.source===id?e.target:e.source).filter(nid=>{const nn=NODES.find(x=>x.id===nid);return nn&&nn.service==='IAM';});
  if(iamNodes.length){
    const iamInfo=iamNodes.map(rid=>{const rn=NODES.find(x=>x.id===rid);return rn?esc(rn.id)+' ('+esc(rn.resourceType)+')':'';}).join('<br>');
    h+='<tr><td class="lb" style="color:#DD344C">'+I18N.iamRoles+'</td><td class="vl">'+iamInfo+'</td></tr>';
  }
  document.getElementById('dpTb').innerHTML=h;
  document.getElementById('dpP').textContent=JSON.stringify(n.properties,null,2);
}
dw.addEventListener('mousedown',ev=>{if(!ev.target.closest('g[data-id]')&&!ev.target.closest('[data-vpc-click]')){isPan=true;lm={x:ev.clientX,y:ev.clientY};desel();}});
dw.addEventListener('mousemove',ev=>{if(!isPan)return;panX+=ev.clientX-lm.x;panY+=ev.clientY-lm.y;lm={x:ev.clientX,y:ev.clientY};applyTx();});
window.addEventListener('mouseup',()=>{isPan=false;});
dw.addEventListener('wheel',ev=>{ev.preventDefault();const f=ev.deltaY>0?.92:1.08;const r=dw.getBoundingClientRect();const mx=ev.clientX-r.left,my=ev.clientY-r.top;panX=mx-(mx-panX)*f;panY=my-(my-panY)*f;zoom=Math.max(.1,Math.min(4,zoom*f));applyTx();},{passive:false});
document.getElementById('zi').onclick=()=>{zoom=Math.min(4,zoom*1.25);applyTx();};
document.getElementById('zo').onclick=()=>{zoom=Math.max(.1,zoom/1.25);applyTx();};
document.getElementById('zf').onclick=()=>{const r=dw.getBoundingClientRect();zoom=Math.min(r.width/LO.totalW,r.height/LO.totalH)*.92;panX=(r.width-LO.totalW*zoom)/2;panY=(r.height-LO.totalH*zoom)/2;applyTx();};
setTimeout(()=>document.getElementById('zf').click(),80);

// ═══════════ SIDEBAR ═══════════
const ZLBL={'pub':I18N.zPub,'priv':I18N.zPriv,'vpc-net':I18N.zNet,'vpc-box':I18N.zVpc,'sls':I18N.zSls,'mgmt':I18N.zMgmt,'sg-meta':I18N.securityGroups,'iam-meta':I18N.iamRoles,'subnet-meta':'Subnets','detail':'Infrastructure Details'};
const ZORD=['pub','priv','vpc-net','sls','mgmt','vpc-box','sg-meta','iam-meta','subnet-meta','detail'];
function sidebarBuild(f){
  const el=document.getElementById('resourceList');el.innerHTML='';
  ZORD.forEach(zone=>{
    const ns=GROUPS[zone];if(!ns)return;
    const filt=ns.filter(n=>!f||n.id.toLowerCase().includes(f)||n.service.toLowerCase().includes(f)||n.type.toLowerCase().includes(f));
    if(!filt.length)return;
    const h=document.createElement('div');h.className='rgt';h.textContent=ZLBL[zone]||zone;el.appendChild(h);
    filt.forEach(n=>{
      const ri=document.createElement('div');ri.className='ri'+(sel===n.id?' sel':'');
      const iu=iconUrlOf(n);
      const icHtml=iu?'<img src="'+iu+'" width="28" height="28" style="border-radius:6px"/>':'<div style="width:28px;height:28px;border-radius:6px;background:'+getColor(n.service)+';display:flex;align-items:center;justify-content:center;color:#fff;font-size:8px;font-weight:bold">'+esc(n.service.substring(0,3))+'</div>';
      ri.innerHTML='<div class="ic">'+icHtml+'</div><div class="rd"><div class="rn">'+esc(n.id)+'</div><div class="rt">'+esc(n.type)+'</div></div>';
      ri.addEventListener('click',()=>selectNode(n.id));
      el.appendChild(ri);
    });
  });
}
document.getElementById('searchBox').addEventListener('input',e=>sidebarBuild(e.target.value.toLowerCase()));
document.getElementById('dpCl').onclick=desel;
document.querySelectorAll('.tb').forEach(t=>{t.addEventListener('click',()=>{document.querySelectorAll('.tb').forEach(x=>x.classList.remove('a'));document.querySelectorAll('.tc').forEach(x=>x.classList.remove('a'));t.classList.add('a');document.getElementById('tab-'+t.dataset.tab).classList.add('a');});});
sidebarBuild('');

// ═══════════ TEMPLATE SWITCHER ═══════════
(async function initTemplateSelector(){
  const sel=document.getElementById('tplSelect');
  const ldEl=document.getElementById('tplLoading');
  try{
    const res=await fetch('/api/templates');
    const templates=await res.json();
    templates.forEach(t=>{
      const opt=document.createElement('option');
      opt.value=t.filename;
      opt.textContent=t.description;
      sel.appendChild(opt);
    });
  }catch(e){console.error(I18N.failedToLoadTemplates,e);}

  sel.addEventListener('change',async function(){
    const fn=this.value;
    if(!fn)return;
    ldEl.classList.add('vis');
    try{
      const res=await fetch('/api/load?template='+encodeURIComponent(fn));
      if(!res.ok){const e=await res.json();alert(e.error||I18N.loadFailed);ldEl.classList.remove('vis');return;}
      window.location.reload();
    }catch(e){alert(I18N.loadError+e);ldEl.classList.remove('vis');}
  });
})();

// ═══════════ LEGEND TOGGLE ═══════════
(function(){
  const hdr=document.getElementById('lgdToggle');
  const body=document.getElementById('lgdBody');
  const arrow=document.getElementById('lgdArrow');
  let open=false;
  hdr.addEventListener('click',()=>{
    open=!open;
    body.classList.toggle('open',open);
    arrow.classList.toggle('open',open);
  });
})();

// ═══════════ FILE UPLOAD ═══════════
document.getElementById('fileUpload').addEventListener('change',async function(){
  const file=this.files[0];if(!file)return;
  const ldEl=document.getElementById('tplLoading');
  ldEl.classList.add('vis');
  try{
    const text=await file.text();
    const parsed=JSON.parse(text);
    if(!parsed.Resources||typeof parsed.Resources!=='object'){alert(I18N.uploadInvalid);ldEl.classList.remove('vis');this.value='';return;}
    const res=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({template:parsed,filename:file.name})});
    if(!res.ok){const e=await res.json();alert(e.error||I18N.loadFailed);ldEl.classList.remove('vis');this.value='';return;}
    window.location.reload();
  }catch(e){alert(I18N.uploadParseFailed+': '+e);ldEl.classList.remove('vis');this.value='';}
});

// ═══════════ DRAG & DROP ═══════════
const dropOverlay=document.getElementById('dropOverlay');
let dragCounter=0;
window.addEventListener('dragenter',ev=>{ev.preventDefault();dragCounter++;dropOverlay.classList.add('vis');});
window.addEventListener('dragleave',ev=>{ev.preventDefault();dragCounter--;if(dragCounter<=0){dragCounter=0;dropOverlay.classList.remove('vis');}});
window.addEventListener('dragover',ev=>{ev.preventDefault();});
window.addEventListener('drop',async function(ev){
  ev.preventDefault();
  dragCounter=0;dropOverlay.classList.remove('vis');
  const file=ev.dataTransfer.files[0];
  if(!file||(!file.name.endsWith('.json')))return;
  const ldEl=document.getElementById('tplLoading');
  ldEl.classList.add('vis');
  try{
    const text=await file.text();
    const parsed=JSON.parse(text);
    if(!parsed.Resources||typeof parsed.Resources!=='object'){alert(I18N.uploadInvalid);ldEl.classList.remove('vis');return;}
    const res=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({template:parsed,filename:file.name})});
    if(!res.ok){const e=await res.json();alert(e.error||I18N.loadFailed);ldEl.classList.remove('vis');return;}
    window.location.reload();
  }catch(e){alert(I18N.uploadParseFailed+': '+e);ldEl.classList.remove('vis');}
});
</script>

<div class="drop-overlay" id="dropOverlay">
<div class="drop-box">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
<p>${e(t('vizUploadTitle'))}</p>
<span>CloudFormation JSON</span>
</div>
</div>

</body>
</html>`;
  }
}
