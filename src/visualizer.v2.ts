import express from 'express';
import { StackAnalysis } from './types';
import { CostEstimator } from './cost';

export class WebVisualizer {
  static start(analysis: StackAnalysis, port = 3456): Promise<number> {
    const app = express();
    app.get('/', (_req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(this.generateHtml(analysis));
    });
    app.get('/api/data', (_req, res) => {
      const costEstimates = CostEstimator.estimate(analysis.resources);
      res.json({ ...analysis, costEstimates });
    });
    return new Promise((resolve, reject) => {
      const server = app.listen(port, '127.0.0.1', () => { resolve(port); });
      server.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') { server.close(); resolve(this.start(analysis, port + 1)); }
        else reject(err);
      });
    });
  }

  private static esc(text: string): string {
    return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
  }

  private static generateHtml(analysis: StackAnalysis): string {
    const costEstimates = CostEstimator.estimate(analysis.resources);
    const totalCost = CostEstimator.totalEstimate(costEstimates);
    const warnings = analysis.warnings;
    const nodes = analysis.resources.map(r => ({ id:r.logicalId, type:r.type, service:r.service, resourceType:r.resourceType, properties:r.properties, deletionPolicy:r.deletionPolicy }));
    const edges = analysis.dependencies.map((d,i) => ({ id:`e${i}`, source:d.source, target:d.target, type:d.type, label:d.reference||d.type }));
    const e = this.esc.bind(this);

    return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AWS CDK Simulator - ${e(analysis.stackName)}</title>
<style>
:root{--c-compute:#ED7100;--c-storage:#3F8624;--c-db:#3B48CC;--c-net:#8C4FFF;--c-sec:#DD344C;--c-integ:#E7157B;--c-mgmt:#E7157B;--c-dev:#C925D1;--bg0:#0f1318;--bg1:#161b22;--bg2:#1c2128;--bdr:#30363d;--t1:#e6edf3;--t2:#8b949e;--accent:#ff9900;}
*{margin:0;padding:0;box-sizing:border-box;}
body{font-family:'Amazon Ember','Segoe UI',system-ui,sans-serif;background:var(--bg0);color:var(--t1);overflow:hidden;height:100vh;}
.hdr{background:linear-gradient(135deg,#1a1f2e,#232f3e);padding:14px 24px;border-bottom:2px solid var(--accent);display:flex;justify-content:space-between;align-items:center;}
.hdr h1{font-size:20px;color:var(--accent);display:flex;align-items:center;gap:8px;}
.hdr h1 svg{width:28px;height:28px;}
.hdr .si{font-size:12px;color:var(--t2);margin-top:2px;}
.sts{display:flex;gap:20px;}.st{text-align:center;}.sv{font-size:22px;font-weight:700;color:var(--accent);}.sl{font-size:10px;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;}
.mn{display:flex;height:calc(100vh - 60px);}
.sb{width:300px;background:var(--bg1);border-right:1px solid var(--bdr);display:flex;flex-direction:column;flex-shrink:0;}
.sb-s{padding:12px;border-bottom:1px solid var(--bdr);}
.sb-s input{width:100%;padding:8px 10px;background:var(--bg2);border:1px solid var(--bdr);border-radius:6px;color:var(--t1);font-size:13px;}
.sb-s input:focus{outline:none;border-color:var(--accent);}
.tbs{display:flex;border-bottom:1px solid var(--bdr);}.tb{flex:1;padding:8px;cursor:pointer;font-size:11px;color:var(--t2);text-align:center;border-bottom:2px solid transparent;transition:all .2s;}.tb:hover{color:var(--t1);}.tb.a{color:var(--accent);border-bottom-color:var(--accent);}
.tby{flex:1;overflow-y:auto;}.tc{display:none;}.tc.a{display:block;}
.rgt{font-size:11px;color:var(--accent);padding:10px 12px 4px;text-transform:uppercase;letter-spacing:.5px;font-weight:600;}
.ri{padding:6px 12px;cursor:pointer;font-size:12px;transition:background .15s;display:flex;align-items:center;gap:8px;border-left:3px solid transparent;}.ri:hover{background:var(--bg2);}.ri.sel{background:var(--bg2);border-left-color:var(--accent);}
.ri .ic{width:28px;height:28px;border-radius:5px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}.ri .ic svg{width:20px;height:20px;}
.ri .rl{overflow:hidden;}.ri .rn{color:var(--t1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;}.ri .rt{font-size:10px;color:var(--t2);display:block;}
.wi{padding:8px 12px;margin:4px 8px;border-radius:6px;font-size:12px;}.wi.error{background:rgba(239,68,68,.12);border-left:3px solid #ef4444;}.wi.warning{background:rgba(245,158,11,.12);border-left:3px solid #f59e0b;}.wi.info{background:rgba(59,130,246,.12);border-left:3px solid #3b82f6;}
.wi .wr{font-weight:600;}.wi .wm{color:var(--t2);margin-top:2px;}.wi .wc{color:#6b7280;font-style:italic;margin-top:2px;font-size:11px;}
.ci{display:flex;justify-content:space-between;padding:5px 12px;font-size:12px;}.ct{border-top:1px solid var(--bdr);margin-top:8px;padding-top:8px;font-weight:700;color:#10b981;}
.dw{flex:1;position:relative;overflow:hidden;background:var(--bg0);}
.dw svg.diagram{position:absolute;top:0;left:0;}
.ctrl{position:absolute;bottom:16px;right:16px;display:flex;flex-direction:column;gap:4px;z-index:10;}
.ctrl button{width:36px;height:36px;border:1px solid var(--bdr);background:var(--bg1);color:var(--t1);border-radius:6px;cursor:pointer;font-size:18px;display:flex;align-items:center;justify-content:center;}.ctrl button:hover{background:var(--bg2);border-color:var(--accent);}
.lgd{position:absolute;bottom:16px;left:16px;background:rgba(22,27,34,.92);border:1px solid var(--bdr);border-radius:8px;padding:12px 16px;font-size:11px;z-index:10;}
.lgd h4{color:var(--accent);margin-bottom:6px;font-size:12px;}.lr{display:flex;align-items:center;gap:6px;margin:3px 0;}.ls{width:14px;height:14px;border-radius:3px;}.ll{width:20px;height:0;border-top:2px solid;}.lld{border-top-style:dashed;}
.dp{width:340px;background:var(--bg1);border-left:1px solid var(--bdr);overflow-y:auto;padding:16px;display:none;flex-shrink:0;}.dp.vis{display:block;}
.dp .cl{float:right;cursor:pointer;color:var(--t2);font-size:20px;line-height:1;}.dp .cl:hover{color:var(--t1);}
.dp h3{color:var(--accent);font-size:15px;margin-bottom:12px;padding-right:24px;word-break:break-all;}
.dp table{width:100%;border-collapse:collapse;}.dp td{padding:5px 6px;font-size:12px;border-bottom:1px solid var(--bdr);vertical-align:top;}
.dp .lb{color:var(--t2);width:90px;}.dp .vl{color:var(--t1);word-break:break-all;}
.dp .pt{font-size:12px;color:var(--t2);margin:14px 0 6px;font-weight:600;}
.dp .pj{background:var(--bg0);border-radius:6px;padding:10px;font-family:'Fira Code',monospace;font-size:11px;color:#7ee787;overflow-x:auto;max-height:400px;overflow-y:auto;white-space:pre-wrap;word-break:break-all;}
</style>
</head>
<body>
<div class="hdr">
<div>
<h1><svg viewBox="0 0 40 40"><path d="M20 4L4 20l16 16 16-16z" fill="none" stroke="#ff9900" stroke-width="2.5"/><path d="M20 12l-8 8 8 8 8-8z" fill="#ff9900" opacity=".3"/><text x="20" y="24" text-anchor="middle" fill="#ff9900" font-size="10" font-weight="bold">CDK</text></svg> AWS CDK Simulator</h1>
<div class="si">${e(analysis.stackName)}${analysis.description ? ' — ' + e(analysis.description) : ''}</div>
</div>
<div class="sts">
<div class="st"><div class="sv">${analysis.resources.length}</div><div class="sl">Resources</div></div>
<div class="st"><div class="sv">${analysis.dependencies.length}</div><div class="sl">Dependencies</div></div>
<div class="st"><div class="sv">${warnings.length}</div><div class="sl">Warnings</div></div>
<div class="st"><div class="sv">$${totalCost.total.toFixed(0)}${totalCost.hasUnknown?'+':''}</div><div class="sl">Est./Month</div></div>
</div>
</div>
<div class="mn">
<div class="sb">
<div class="sb-s"><input id="searchBox" placeholder="🔍 リソースを検索..."></div>
<div class="tbs"><div class="tb a" data-tab="resources">リソース</div><div class="tb" data-tab="warnings">警告 (${warnings.length})</div><div class="tb" data-tab="costs">コスト</div></div>
<div class="tby">
<div class="tc a" id="tab-resources"><div id="resourceList"></div></div>
<div class="tc" id="tab-warnings">
${warnings.map(w=>`<div class="wi ${w.severity}"><div class="wr">${e(w.resourceId)}</div><div class="wm">${e(w.message)}</div>${w.recommendation?`<div class="wc">→ ${e(w.recommendation)}</div>`:''}</div>`).join('')}
${warnings.length===0?'<div style="color:#10b981;padding:16px;">✅ 検証警告なし</div>':''}
</div>
<div class="tc" id="tab-costs">
${costEstimates.map(c=>`<div class="ci"><span>${e(c.resourceId)}</span><span>${c.monthlyEstimateUSD!==null?'$'+c.monthlyEstimateUSD.toFixed(2):'依存'}</span></div>`).join('')}
<div class="ci ct"><span>合計 (固定費)</span><span>$${totalCost.total.toFixed(2)}/月</span></div>
${totalCost.hasUnknown?'<div style="font-size:11px;color:#6b7280;padding:4px 12px;">※使用量依存リソースは含まず</div>':''}
</div>
</div>
</div>
<div class="dw" id="dw">
<svg class="diagram" id="diagram" xmlns="http://www.w3.org/2000/svg"></svg>
<div class="ctrl"><button id="zi" title="Zoom In">+</button><button id="zo" title="Zoom Out">−</button><button id="zf" title="Fit">⊡</button></div>
<div class="lgd">
<h4>凡例</h4>
<div class="lr"><div class="ls" style="background:var(--c-compute)"></div>Compute / Containers</div>
<div class="lr"><div class="ls" style="background:var(--c-storage)"></div>Storage</div>
<div class="lr"><div class="ls" style="background:var(--c-db)"></div>Database</div>
<div class="lr"><div class="ls" style="background:var(--c-net)"></div>Networking</div>
<div class="lr"><div class="ls" style="background:var(--c-sec)"></div>Security / IAM</div>
<div class="lr"><div class="ls" style="background:var(--c-integ)"></div>Integration / Mgmt</div>
<div style="margin-top:6px"></div>
<div class="lr"><div class="ll" style="border-color:#ef4444"></div>明示的依存</div>
<div class="lr"><div class="ll lld" style="border-color:#58a6ff"></div>暗黙的参照</div>
</div>
</div>
<div class="dp" id="dp">
<span class="cl" id="dpCl">&times;</span>
<h3 id="dpT"></h3>
<table id="dpTb"></table>
<div class="pt">Properties</div>
<div class="pj" id="dpP"></div>
</div>
</div>

<script>
// ────────── DATA ──────────
const NODES=${JSON.stringify(nodes)};
const EDGES=${JSON.stringify(edges)};
const WARNS=${JSON.stringify(warnings)};

// ────────── AWS Architecture Icons (SVG, simplified from official 2024 icon set) ──────────
const CAT_COLORS={
  Compute:'#ED7100',Containers:'#ED7100',Storage:'#3F8624',Database:'#3B48CC',
  Networking:'#8C4FFF',Security:'#DD344C',Integration:'#E7157B',Management:'#E7157B',
  DevTools:'#C925D1',General:'#232F3E'
};
const SVC_CAT={
  EC2:'Compute',Lambda:'Compute',ECS:'Containers',EKS:'Containers',
  S3:'Storage',EFS:'Storage',Glacier:'Storage',
  RDS:'Database',DynamoDB:'Database',ElastiCache:'Database',Neptune:'Database',Redshift:'Database',
  ElasticLoadBalancingV2:'Networking',CloudFront:'Networking',Route53:'Networking',
  ApiGateway:'Networking',ApiGatewayV2:'Networking',
  IAM:'Security',KMS:'Security',WAFv2:'Security',Cognito:'Security',SecretsManager:'Security',
  SNS:'Integration',SQS:'Integration',StepFunctions:'Integration',EventBridge:'Integration',Events:'Integration',
  CloudWatch:'Management',Logs:'Management',CloudFormation:'Management',SSM:'Management',
  CodePipeline:'DevTools',CodeBuild:'DevTools'
};
function catColor(svc){return CAT_COLORS[SVC_CAT[svc]]||CAT_COLORS.General;}

// Icon SVG markup (viewBox 0 0 40 40, white strokes on transparent)
const ICONS={
EC2:\`<rect x="8" y="6" width="24" height="28" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="12" y1="12" x2="28" y2="12" stroke="#fff" stroke-width="1"/><line x1="12" y1="17" x2="28" y2="17" stroke="#fff" stroke-width="1"/><rect x="12" y="22" width="6" height="6" rx="1" fill="#fff" opacity=".6"/><rect x="22" y="22" width="6" height="6" rx="1" fill="#fff" opacity=".6"/>\`,
Lambda:\`<text x="20" y="28" text-anchor="middle" fill="#fff" font-size="22" font-weight="bold" font-family="serif">λ</text>\`,
ECS:\`<rect x="6" y="10" width="12" height="9" rx="1.5" fill="none" stroke="#fff" stroke-width="1.3"/><rect x="22" y="10" width="12" height="9" rx="1.5" fill="none" stroke="#fff" stroke-width="1.3"/><rect x="6" y="23" width="12" height="9" rx="1.5" fill="none" stroke="#fff" stroke-width="1.3"/><rect x="22" y="23" width="12" height="9" rx="1.5" fill="none" stroke="#fff" stroke-width="1.3"/><circle cx="10" cy="14" r="1.5" fill="#fff"/><circle cx="26" cy="14" r="1.5" fill="#fff"/><circle cx="10" cy="27" r="1.5" fill="#fff"/><circle cx="26" cy="27" r="1.5" fill="#fff"/>\`,
EKS:\`<polygon points="20,6 34,14 34,28 20,36 6,28 6,14" fill="none" stroke="#fff" stroke-width="1.5"/><polygon points="20,12 28,16.5 28,25 20,29.5 12,25 12,16.5" fill="#fff" opacity=".25"/><text x="20" y="24" text-anchor="middle" fill="#fff" font-size="8" font-weight="bold">K8s</text>\`,
S3:\`<path d="M10 10Q10 6 20 6Q30 6 30 10L30 30Q30 34 20 34Q10 34 10 30Z" fill="none" stroke="#fff" stroke-width="1.5"/><ellipse cx="20" cy="10" rx="10" ry="4" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M10 18Q10 22 20 22Q30 22 30 18" fill="none" stroke="#fff" stroke-width="1" opacity=".5"/>\`,
EFS:\`<path d="M8 12h24v18H8z" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M8 12L14 6h24v18l-6 6" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="32" y1="6" x2="32" y2="24" stroke="#fff" stroke-width="1.5"/><line x1="14" y1="20" x2="26" y2="20" stroke="#fff" stroke-width="1"/><line x1="14" y1="24" x2="22" y2="24" stroke="#fff" stroke-width="1"/>\`,
RDS:\`<ellipse cx="20" cy="10" rx="12" ry="4" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M8 10v20q0 4 12 4q12 0 12-4V10" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M8 18q0 4 12 4q12 0 12-4" fill="none" stroke="#fff" stroke-width="1" opacity=".5"/><path d="M8 26q0 4 12 4q12 0 12-4" fill="none" stroke="#fff" stroke-width="1" opacity=".5"/>\`,
DynamoDB:\`<path d="M6 14L20 8L34 14V28L20 34L6 28Z" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="6" y1="14" x2="34" y2="14" stroke="#fff" stroke-width="1"/><path d="M10 19h20M12 23h16M14 27h12" stroke="#fff" stroke-width="1.2" opacity=".7"/><path d="M30 11l2 2-2 2" fill="none" stroke="#fff" stroke-width="1"/>\`,
ElastiCache:\`<circle cx="20" cy="20" r="12" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M14 16h12M14 20h12M14 24h12" stroke="#fff" stroke-width="1.2"/><path d="M26 14l2.5 2-2.5 2" fill="none" stroke="#fff" stroke-width="1"/>\`,
ElasticLoadBalancingV2:\`<circle cx="20" cy="11" r="5" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="20" y1="16" x2="20" y2="21" stroke="#fff" stroke-width="1.5"/><line x1="10" y1="21" x2="30" y2="21" stroke="#fff" stroke-width="1.5"/><line x1="10" y1="21" x2="10" y2="27" stroke="#fff" stroke-width="1.5"/><line x1="20" y1="21" x2="20" y2="27" stroke="#fff" stroke-width="1.5"/><line x1="30" y1="21" x2="30" y2="27" stroke="#fff" stroke-width="1.5"/><circle cx="10" cy="30" r="3" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="20" cy="30" r="3" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="30" cy="30" r="3" fill="none" stroke="#fff" stroke-width="1.2"/>\`,
CloudFront:\`<circle cx="20" cy="20" r="13" fill="none" stroke="#fff" stroke-width="1.5"/><ellipse cx="20" cy="20" rx="6" ry="13" fill="none" stroke="#fff" stroke-width="1"/><line x1="7" y1="15" x2="33" y2="15" stroke="#fff" stroke-width=".8"/><line x1="7" y1="25" x2="33" y2="25" stroke="#fff" stroke-width=".8"/><path d="M28 10l3-2M30 20l3 0M28 30l3 2" stroke="#fff" stroke-width="1.2"/>\`,
Route53:\`<circle cx="20" cy="20" r="13" fill="none" stroke="#fff" stroke-width="1.5"/><ellipse cx="20" cy="20" rx="6" ry="13" fill="none" stroke="#fff" stroke-width="1"/><line x1="7" y1="20" x2="33" y2="20" stroke="#fff" stroke-width="1"/><text x="20" y="17" text-anchor="middle" fill="#fff" font-size="8" font-weight="bold">53</text>\`,
ApiGateway:\`<rect x="8" y="8" width="24" height="24" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M16 14l4-4 4 4" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="20" y1="10" x2="20" y2="30" stroke="#fff" stroke-width="1.5"/><path d="M16 26l4 4 4-4" fill="none" stroke="#fff" stroke-width="1.5"/>\`,
ApiGatewayV2:\`<rect x="8" y="8" width="24" height="24" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M16 14l4-4 4 4" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="20" y1="10" x2="20" y2="30" stroke="#fff" stroke-width="1.5"/><path d="M16 26l4 4 4-4" fill="none" stroke="#fff" stroke-width="1.5"/>\`,
IAM:\`<circle cx="20" cy="12" r="5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M10 34v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#fff" stroke-width="1.5"/><rect x="16" y="22" width="8" height="6" rx="1" fill="none" stroke="#fff" stroke-width="1.3"/><line x1="20" y1="24" x2="20" y2="26" stroke="#fff" stroke-width="1.2"/>\`,
KMS:\`<circle cx="16" cy="18" r="8" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="24" y1="18" x2="34" y2="18" stroke="#fff" stroke-width="1.5"/><line x1="30" y1="18" x2="30" y2="24" stroke="#fff" stroke-width="1.5"/><line x1="34" y1="18" x2="34" y2="22" stroke="#fff" stroke-width="1.5"/><circle cx="16" cy="18" r="3" fill="#fff" opacity=".4"/>\`,
WAFv2:\`<path d="M20 6L34 12V24C34 30 28 35 20 36C12 35 6 30 6 24V12Z" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M14 20l4 4 8-10" fill="none" stroke="#fff" stroke-width="2"/>\`,
Cognito:\`<circle cx="20" cy="12" r="5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M10 32v-4a10 10 0 0 1 20 0v4" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="30" cy="17" r="3" fill="none" stroke="#fff" stroke-width="1.2"/>\`,
SecretsManager:\`<rect x="10" y="14" width="20" height="16" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M14 14v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="20" cy="22" r="2" fill="#fff"/><line x1="20" y1="24" x2="20" y2="27" stroke="#fff" stroke-width="1.5"/>\`,
SNS:\`<path d="M20 8L32 16V30L20 34L8 30V16Z" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="20" cy="18" r="4" fill="none" stroke="#fff" stroke-width="1.3"/><path d="M24 15l4-3M24 21l4 3M16 15l-4-3M16 21l-4 3" stroke="#fff" stroke-width="1"/>\`,
SQS:\`<rect x="6" y="12" width="28" height="16" rx="3" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M12 20h10l-3-3M22 20l-3 3" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="10" y1="16" x2="10" y2="24" stroke="#fff" stroke-width="1" opacity=".5"/><line x1="30" y1="16" x2="30" y2="24" stroke="#fff" stroke-width="1" opacity=".5"/>\`,
StepFunctions:\`<circle cx="20" cy="10" r="4" fill="none" stroke="#fff" stroke-width="1.3"/><line x1="20" y1="14" x2="20" y2="18" stroke="#fff" stroke-width="1.3"/><rect x="14" y="18" width="12" height="6" rx="1" fill="none" stroke="#fff" stroke-width="1.3"/><line x1="20" y1="24" x2="20" y2="28" stroke="#fff" stroke-width="1.3"/><circle cx="20" cy="32" r="4" fill="none" stroke="#fff" stroke-width="1.3"/>\`,
EventBridge:\`<rect x="8" y="8" width="24" height="24" rx="3" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="20" cy="20" r="6" fill="none" stroke="#fff" stroke-width="1.3"/><path d="M20 14v-4M26 20h4M20 26v4M14 20h-4" stroke="#fff" stroke-width="1.2"/><circle cx="20" cy="20" r="2" fill="#fff"/>\`,
Events:\`<rect x="8" y="8" width="24" height="24" rx="3" fill="none" stroke="#fff" stroke-width="1.5"/><circle cx="20" cy="20" r="6" fill="none" stroke="#fff" stroke-width="1.3"/><circle cx="20" cy="20" r="2" fill="#fff"/>\`,
CloudWatch:\`<circle cx="20" cy="20" r="13" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="20" y1="20" x2="20" y2="12" stroke="#fff" stroke-width="1.5"/><line x1="20" y1="20" x2="27" y2="24" stroke="#fff" stroke-width="1.5"/><circle cx="20" cy="20" r="2" fill="#fff"/>\`,
Logs:\`<rect x="10" y="6" width="20" height="28" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="14" y1="12" x2="26" y2="12" stroke="#fff" stroke-width="1"/><line x1="14" y1="16" x2="26" y2="16" stroke="#fff" stroke-width="1"/><line x1="14" y1="20" x2="26" y2="20" stroke="#fff" stroke-width="1"/><line x1="14" y1="24" x2="22" y2="24" stroke="#fff" stroke-width="1"/><path d="M24 24l4 4-4 4" fill="none" stroke="#fff" stroke-width="1.3"/>\`,
CloudFormation:\`<path d="M20 6l14 8v14l-14 8-14-8V14z" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M14 18h12M14 22h8" stroke="#fff" stroke-width="1"/><circle cx="20" cy="14" r="2" fill="#fff" opacity=".7"/>\`,
SSM:\`<rect x="8" y="8" width="24" height="24" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M14 16l3 3-3 3M22 16h6M22 22h4" stroke="#fff" stroke-width="1.3"/>\`,
Subnet:\`<rect x="6" y="8" width="28" height="24" rx="2" fill="#fff" opacity=".12" stroke="#fff" stroke-width="1"/><text x="20" y="12" text-anchor="middle" fill="#fff" font-size="7">SUBNET</text>\`,
VPC:\`<rect x="4" y="4" width="32" height="32" rx="4" fill="#fff" opacity=".08" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 2"/><text x="20" y="22" text-anchor="middle" fill="#fff" font-size="9" font-weight="bold">VPC</text>\`,
InternetGateway:\`<circle cx="20" cy="14" r="7" fill="none" stroke="#fff" stroke-width="1.3"/><text x="20" y="17" text-anchor="middle" fill="#fff" font-size="7">IGW</text><line x1="20" y1="21" x2="20" y2="28" stroke="#fff" stroke-width="1.3"/><line x1="14" y1="28" x2="26" y2="28" stroke="#fff" stroke-width="1.5"/><line x1="14" y1="31" x2="26" y2="31" stroke="#fff" stroke-width="1.5"/>\`,
VPCGatewayAttachment:\`<line x1="8" y1="20" x2="32" y2="20" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="20" r="4" fill="none" stroke="#fff" stroke-width="1.3"/><circle cx="28" cy="20" r="4" fill="none" stroke="#fff" stroke-width="1.3"/>\`,
SecurityGroup:\`<path d="M20 6L34 12V24C34 30 28 35 20 36C12 35 6 30 6 24V12Z" fill="none" stroke="#fff" stroke-width="1.5"/><text x="20" y="23" text-anchor="middle" fill="#fff" font-size="7" font-weight="bold">SG</text>\`,
CodePipeline:\`<circle cx="10" cy="20" r="4" fill="none" stroke="#fff" stroke-width="1.3"/><rect x="18" y="16" width="8" height="8" rx="1" fill="none" stroke="#fff" stroke-width="1.3"/><circle cx="34" cy="20" r="4" fill="none" stroke="#fff" stroke-width="1.3"/><line x1="14" y1="20" x2="18" y2="20" stroke="#fff" stroke-width="1.3"/><line x1="26" y1="20" x2="30" y2="20" stroke="#fff" stroke-width="1.3"/>\`,
CodeBuild:\`<rect x="8" y="8" width="24" height="24" rx="2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M14 16l-3 4 3 4M26 16l3 4-3 4" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="18" y1="26" x2="22" y2="14" stroke="#fff" stroke-width="1.3"/>\`,
};
const GENERIC_ICON='<rect x="8" y="8" width="24" height="24" rx="3" fill="none" stroke="#fff" stroke-width="1.5"/><text x="20" y="23" text-anchor="middle" fill="#fff" font-size="8">AWS</text>';
function iconOf(n){return ICONS[n.resourceType]||ICONS[n.service]||GENERIC_ICON;}

// ────────── LAYOUT ──────────
const IW=56,IH=56,LH=32,CW=150,CH=115,TGAP=60,GPAD=30;
const TIER_MAP={
'CloudFront::Distribution':0,'Route53::HostedZone':0,'Route53::RecordSet':0,'WAFv2::WebACL':0,'CertificateManager::Certificate':0,
'ElasticLoadBalancingV2::LoadBalancer':1,'ElasticLoadBalancingV2::Listener':1,'ElasticLoadBalancingV2::TargetGroup':1,'ApiGateway::RestApi':1,'ApiGatewayV2::Api':1,
'EC2::VPC':2,'EC2::Subnet':2,'EC2::InternetGateway':2,'EC2::NatGateway':2,'EC2::VPCGatewayAttachment':2,'EC2::RouteTable':2,'EC2::Route':2,'EC2::SecurityGroup':2,'EC2::SubnetRouteTableAssociation':2,'EC2::EIP':2,
'EC2::Instance':3,'ECS::Cluster':3,'ECS::Service':3,'ECS::TaskDefinition':3,'EKS::Cluster':3,'Lambda::Function':3,'Lambda::Permission':3,'StepFunctions::StateMachine':3,
'RDS::DBInstance':4,'RDS::DBCluster':4,'RDS::DBSubnetGroup':4,'DynamoDB::Table':4,'ElastiCache::CacheCluster':4,'ElastiCache::ReplicationGroup':4,'S3::Bucket':4,'S3::BucketPolicy':4,'EFS::FileSystem':4,
'SNS::Topic':5,'SNS::Subscription':5,'SQS::Queue':5,'Events::Rule':5,'EventBridge::Rule':5,
'IAM::Role':6,'IAM::Policy':6,'IAM::ManagedPolicy':6,'IAM::InstanceProfile':6,'KMS::Key':6,'KMS::Alias':6,'Logs::LogGroup':6,'CloudWatch::Alarm':6,'SSM::Parameter':6,'SecretsManager::Secret':6,'CloudFormation::CustomResource':6,
};
const SVC_TIER={CloudFront:0,Route53:0,WAFv2:0,ElasticLoadBalancingV2:1,ApiGateway:1,ApiGatewayV2:1,EC2:2,ECS:3,EKS:3,Lambda:3,StepFunctions:3,RDS:4,DynamoDB:4,S3:4,ElastiCache:4,EFS:4,SNS:5,SQS:5,EventBridge:5,Events:5,IAM:6,KMS:6,Logs:6,CloudWatch:6,SSM:6,SecretsManager:6};
const TIER_LBL=['Edge / CDN','Ingress / API','Networking','Compute','Data / Storage','Integration','Security / Management'];
function getTier(n){const k=n.service+'::'+n.resourceType;if(TIER_MAP[k]!==undefined)return TIER_MAP[k];return SVC_TIER[n.service]??6;}

function doLayout(){
  const tiers={};NODES.forEach(n=>{const t=getTier(n);if(!tiers[t])tiers[t]=[];tiers[t].push(n);});
  const used=Object.keys(tiers).map(Number).sort((a,b)=>a-b);
  const pos={},tbnd={};
  let cy=GPAD;
  used.forEach(ti=>{
    const tn=tiers[ti],cols=tn.length,rw=cols*CW;
    tn.forEach((n,ci)=>{pos[n.id]={x:GPAD+ci*CW+CW/2,y:cy+CH/2,tier:ti,node:n};});
    tbnd[ti]={x:GPAD/2,y:cy-14,w:Math.max(rw+GPAD,300),h:CH+28,label:TIER_LBL[ti]||'Other'};
    cy+=CH+TGAP;
  });
  const mw=Math.max(...Object.values(tbnd).map(b=>b.w));
  used.forEach(ti=>{
    const tn=tiers[ti],cols=tn.length,rw=cols*CW,ox=(mw-rw)/2;
    tn.forEach((n,ci)=>{pos[n.id].x=GPAD+ox+ci*CW+CW/2;});
    tbnd[ti].w=mw+GPAD;
  });
  return{pos,tbnd,used,tw:mw+GPAD*2,th:cy+GPAD};
}
const L=doLayout(),{pos,tbnd,used,tw,th}=L;

// ────────── RENDER SVG ──────────
const dw=document.getElementById('dw');
const svg=document.getElementById('diagram');
const NS='http://www.w3.org/2000/svg';
svg.setAttribute('viewBox','0 0 '+tw+' '+th);
svg.setAttribute('width',String(tw));svg.setAttribute('height',String(th));
svg.style.width=tw+'px';svg.style.height=th+'px';

// Defs: arrow markers
const defs=document.createElementNS(NS,'defs');
[['ar0','#ef4444'],['ar1','#58a6ff']].forEach(([id,col])=>{
  const m=document.createElementNS(NS,'marker');
  m.setAttribute('id',id);m.setAttribute('viewBox','0 0 10 10');m.setAttribute('refX','9');m.setAttribute('refY','5');
  m.setAttribute('markerWidth','8');m.setAttribute('markerHeight','8');m.setAttribute('orient','auto-start-reverse');
  const p=document.createElementNS(NS,'path');p.setAttribute('d','M0 1L10 5L0 9z');p.setAttribute('fill',col);
  m.appendChild(p);defs.appendChild(m);
});
// Drop shadow
const flt=document.createElementNS(NS,'filter');flt.setAttribute('id','shd');flt.setAttribute('x','-20%');flt.setAttribute('y','-20%');flt.setAttribute('width','140%');flt.setAttribute('height','140%');
const ds=document.createElementNS(NS,'feDropShadow');ds.setAttribute('dx','0');ds.setAttribute('dy','2');ds.setAttribute('stdDeviation','3');ds.setAttribute('flood-color','rgba(0,0,0,0.5)');
flt.appendChild(ds);defs.appendChild(flt);svg.appendChild(defs);

// Tier backgrounds
used.forEach(ti=>{
  const b=tbnd[ti];
  const r=document.createElementNS(NS,'rect');
  r.setAttribute('x',String(b.x));r.setAttribute('y',String(b.y));r.setAttribute('width',String(b.w));r.setAttribute('height',String(b.h));
  r.setAttribute('rx','8');r.setAttribute('fill','rgba(255,255,255,0.02)');r.setAttribute('stroke','rgba(255,255,255,0.06)');r.setAttribute('stroke-width','1');
  svg.appendChild(r);
  const l=document.createElementNS(NS,'text');
  l.setAttribute('x',String(b.x+12));l.setAttribute('y',String(b.y+4));l.setAttribute('fill','rgba(255,255,255,0.25)');l.setAttribute('font-size','11');l.setAttribute('font-weight','600');
  l.textContent=b.label;svg.appendChild(l);
});

// Edges
const edgeEls=[];
EDGES.forEach(e=>{
  const s=pos[e.source],t=pos[e.target];if(!s||!t)return;
  const isEx=e.type==='explicit';
  const p=document.createElementNS(NS,'path');
  const dy=t.y-s.y,dx=t.x-s.x;
  let sx=s.x,sy=s.y+IH/2+4,tx=t.x,ty=t.y-IH/2-LH/2;
  if(Math.abs(dy)<CH){
    if(dx>0){sx=s.x+IW/2+4;tx=t.x-IW/2-4;}else{sx=s.x-IW/2-4;tx=t.x+IW/2+4;}
    sy=s.y;ty=t.y;const cx=(sx+tx)/2;
    p.setAttribute('d','M'+sx+','+sy+' C'+cx+','+sy+' '+cx+','+ty+' '+tx+','+ty);
  }else if(dy<0){
    sy=s.y-IH/2-LH/2;ty=t.y+IH/2+4;
    const c1=sy-Math.abs(dy)*.3,c2=ty+Math.abs(dy)*.3;
    p.setAttribute('d','M'+sx+','+sy+' C'+sx+','+c1+' '+tx+','+c2+' '+tx+','+ty);
  }else{
    const c1=sy+dy*.3,c2=ty-dy*.3;
    p.setAttribute('d','M'+sx+','+sy+' C'+sx+','+c1+' '+tx+','+c2+' '+tx+','+ty);
  }
  p.setAttribute('fill','none');p.setAttribute('stroke',isEx?'#ef4444':'#58a6ff');
  p.setAttribute('stroke-width',isEx?'2':'1.2');p.setAttribute('marker-end',isEx?'url(#ar0)':'url(#ar1)');
  if(!isEx)p.setAttribute('stroke-dasharray','6 3');
  p.setAttribute('opacity','0.45');p.dataset.source=e.source;p.dataset.target=e.target;p.classList.add('edge');
  svg.appendChild(p);edgeEls.push(p);
});

// Nodes
const nodeEls={};
Object.entries(pos).forEach(([id,p])=>{
  const n=p.node,cc=catColor(n.service);
  const g=document.createElementNS(NS,'g');
  g.setAttribute('transform','translate('+(p.x-IW/2)+','+(p.y-IH/2)+')');g.classList.add('ng');g.dataset.id=id;g.style.cursor='pointer';
  // bg
  const bg=document.createElementNS(NS,'rect');
  bg.setAttribute('x','0');bg.setAttribute('y','0');bg.setAttribute('width',String(IW));bg.setAttribute('height',String(IH));bg.setAttribute('rx','10');
  bg.setAttribute('fill',cc);bg.setAttribute('filter','url(#shd)');bg.setAttribute('opacity','0.9');g.appendChild(bg);
  // border
  const bd=document.createElementNS(NS,'rect');
  bd.setAttribute('x','0');bd.setAttribute('y','0');bd.setAttribute('width',String(IW));bd.setAttribute('height',String(IH));bd.setAttribute('rx','10');
  bd.setAttribute('fill','none');bd.setAttribute('stroke','#fff');bd.setAttribute('stroke-width','0');bd.classList.add('nb');g.appendChild(bd);
  // icon
  const ic=document.createElementNS(NS,'svg');
  ic.setAttribute('x','8');ic.setAttribute('y','8');ic.setAttribute('width',String(IW-16));ic.setAttribute('height',String(IH-16));ic.setAttribute('viewBox','0 0 40 40');
  ic.innerHTML=iconOf(n);g.appendChild(ic);
  // name label
  const nm=document.createElementNS(NS,'text');
  nm.setAttribute('x',String(IW/2));nm.setAttribute('y',String(IH+14));nm.setAttribute('text-anchor','middle');nm.setAttribute('fill','#e6edf3');nm.setAttribute('font-size','11');nm.setAttribute('font-weight','600');
  nm.textContent=id.length>18?id.substring(0,16)+'..':id;g.appendChild(nm);
  // type label
  const tl=document.createElementNS(NS,'text');
  tl.setAttribute('x',String(IW/2));tl.setAttribute('y',String(IH+26));tl.setAttribute('text-anchor','middle');tl.setAttribute('fill','#8b949e');tl.setAttribute('font-size','9');
  tl.textContent=n.service+'::'+n.resourceType;g.appendChild(tl);
  // warning badge
  const hasErr=WARNS.some(w=>w.resourceId===id&&w.severity==='error');
  const hasW=WARNS.some(w=>w.resourceId===id&&(w.severity==='warning'||w.severity==='error'));
  if(hasW){
    const wc=document.createElementNS(NS,'circle');wc.setAttribute('cx',String(IW-4));wc.setAttribute('cy','4');wc.setAttribute('r','7');wc.setAttribute('fill',hasErr?'#ef4444':'#f59e0b');g.appendChild(wc);
    const wt=document.createElementNS(NS,'text');wt.setAttribute('x',String(IW-4));wt.setAttribute('y','7.5');wt.setAttribute('text-anchor','middle');wt.setAttribute('fill','#fff');wt.setAttribute('font-size','9');wt.setAttribute('font-weight','bold');wt.textContent='!';g.appendChild(wt);
  }
  svg.appendChild(g);nodeEls[id]={g,bg,bd,pos:p};
  g.addEventListener('mouseenter',()=>{bd.setAttribute('stroke-width','2.5');hlCon(id,true);});
  g.addEventListener('mouseleave',()=>{if(selNode!==id){bd.setAttribute('stroke-width','0');hlCon(id,false);}});
  g.addEventListener('click',ev=>{ev.stopPropagation();selectNode(id);});
});

// ────────── INTERACTION ──────────
let selNode=null,panX=0,panY=0,zoom=1,isPan=false,lm={x:0,y:0};
function applyTx(){svg.style.transform='translate('+panX+'px,'+panY+'px) scale('+zoom+')';svg.style.transformOrigin='0 0';}
function hlCon(id,on){edgeEls.forEach(p=>{if(p.dataset.source===id||p.dataset.target===id){p.setAttribute('opacity',on?'1':'0.45');p.setAttribute('stroke-width',on?'3':(p.getAttribute('stroke')==='#ef4444'?'2':'1.2'));}});}
function selectNode(id){
  if(selNode&&nodeEls[selNode]){nodeEls[selNode].bd.setAttribute('stroke-width','0');nodeEls[selNode].bd.setAttribute('stroke','#fff');hlCon(selNode,false);}
  selNode=id;const ne=nodeEls[id];if(!ne)return;
  ne.bd.setAttribute('stroke-width','3');ne.bd.setAttribute('stroke','#ff9900');hlCon(id,true);
  Object.entries(nodeEls).forEach(([nid,nel])=>{
    const con=EDGES.some(e=>(e.source===id&&e.target===nid)||(e.target===id&&e.source===nid));
    nel.bg.setAttribute('opacity',(nid===id||con)?'0.95':'0.3');
  });
  buildRL(document.getElementById('searchBox').value.toLowerCase());
  const n=NODES.find(x=>x.id===id);if(!n)return;
  document.getElementById('dp').classList.add('vis');document.getElementById('dpT').textContent=id;
  let h='<tr><td class="lb">タイプ</td><td class="vl">'+esc(n.type)+'</td></tr><tr><td class="lb">サービス</td><td class="vl">'+esc(n.service)+'</td></tr><tr><td class="lb">リソース</td><td class="vl">'+esc(n.resourceType)+'</td></tr><tr><td class="lb">削除ポリシー</td><td class="vl">'+esc(n.deletionPolicy)+'</td></tr>';
  const dp=EDGES.filter(x=>x.source===id),db=EDGES.filter(x=>x.target===id);
  if(dp.length)h+='<tr><td class="lb">依存先</td><td class="vl">'+dp.map(d=>esc(d.target)).join(', ')+'</td></tr>';
  if(db.length)h+='<tr><td class="lb">被依存</td><td class="vl">'+db.map(d=>esc(d.source)).join(', ')+'</td></tr>';
  const nw=WARNS.filter(w=>w.resourceId===id);
  if(nw.length)h+='<tr><td class="lb" style="color:#ef4444">警告</td><td class="vl" style="color:#ef4444">'+nw.map(w=>esc(w.message)).join('<br>')+'</td></tr>';
  document.getElementById('dpTb').innerHTML=h;
  document.getElementById('dpP').textContent=JSON.stringify(n.properties,null,2);
}
function desel(){
  if(selNode&&nodeEls[selNode]){nodeEls[selNode].bd.setAttribute('stroke-width','0');hlCon(selNode,false);}
  selNode=null;Object.values(nodeEls).forEach(ne=>ne.bg.setAttribute('opacity','0.9'));
  document.getElementById('dp').classList.remove('vis');buildRL(document.getElementById('searchBox').value.toLowerCase());
}
function esc(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML;}

dw.addEventListener('mousedown',ev=>{if(!ev.target.closest('.ng')){isPan=true;lm={x:ev.clientX,y:ev.clientY};desel();}});
dw.addEventListener('mousemove',ev=>{if(!isPan)return;panX+=ev.clientX-lm.x;panY+=ev.clientY-lm.y;lm={x:ev.clientX,y:ev.clientY};applyTx();});
window.addEventListener('mouseup',()=>{isPan=false;});
dw.addEventListener('wheel',ev=>{ev.preventDefault();const f=ev.deltaY>0?.92:1.08;const r=dw.getBoundingClientRect();const mx=ev.clientX-r.left,my=ev.clientY-r.top;panX=mx-(mx-panX)*f;panY=my-(my-panY)*f;zoom=Math.max(.15,Math.min(3,zoom*f));applyTx();},{passive:false});
document.getElementById('zi').onclick=()=>{zoom=Math.min(3,zoom*1.2);applyTx();};
document.getElementById('zo').onclick=()=>{zoom=Math.max(.15,zoom/1.2);applyTx();};
document.getElementById('zf').onclick=()=>{const r=dw.getBoundingClientRect();zoom=Math.min(r.width/tw,r.height/th)*.9;panX=(r.width-tw*zoom)/2;panY=(r.height-th*zoom)/2;applyTx();};
setTimeout(()=>document.getElementById('zf').click(),100);

// ────────── SIDEBAR ──────────
function buildRL(f){
  const l=document.getElementById('resourceList');l.innerHTML='';const gs={};
  NODES.forEach(n=>{if(f&&!n.id.toLowerCase().includes(f)&&!n.service.toLowerCase().includes(f)&&!n.type.toLowerCase().includes(f))return;if(!gs[n.service])gs[n.service]=[];gs[n.service].push(n);});
  Object.entries(gs).sort((a,b)=>a[0].localeCompare(b[0])).forEach(([svc,ns])=>{
    const h=document.createElement('div');h.className='rgt';h.textContent=svc;l.appendChild(h);
    ns.forEach(n=>{
      const el=document.createElement('div');el.className='ri'+(selNode===n.id?' sel':'');
      el.innerHTML='<div class="ic" style="background:'+catColor(n.service)+'"><svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">'+iconOf(n)+'</svg></div><div class="rl"><span class="rn">'+esc(n.id)+'</span><span class="rt">'+esc(n.type)+'</span></div>';
      el.onclick=()=>selectNode(n.id);l.appendChild(el);
    });
  });
}
document.getElementById('searchBox').addEventListener('input',e=>buildRL(e.target.value.toLowerCase()));
document.getElementById('dpCl').onclick=desel;
document.querySelectorAll('.tb').forEach(t=>{t.addEventListener('click',()=>{document.querySelectorAll('.tb').forEach(x=>x.classList.remove('a'));document.querySelectorAll('.tc').forEach(x=>x.classList.remove('a'));t.classList.add('a');document.getElementById('tab-'+t.dataset.tab).classList.add('a');});});
buildRL('');
</script>
</body>
</html>`;
  }
}
