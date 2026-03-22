import { WebVisualizer } from '../src/visualizer';
import { makeMinimalAnalysis } from './fixtures';
import * as vm from 'vm';

/**
 * Extract the content of the first <script>...</script> block from an HTML string.
 */
function extractScript(html: string): string {
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('No <script> block found in HTML');
  return m[1];
}

describe('WebVisualizer.generateHtml', () => {
  let html: string;

  beforeAll(() => {
    html = WebVisualizer.generateHtml(makeMinimalAnalysis());
  });

  // ──────────────────────────────
  //  STRUCTURAL INTEGRITY
  // ──────────────────────────────

  test('returns non-empty HTML starting with <!DOCTYPE html>', () => {
    expect(html.length).toBeGreaterThan(1000);
    expect(html.trimStart().startsWith('<!DOCTYPE html>')).toBe(true);
  });

  test('HTML has matching opening and closing tags for html, head, body', () => {
    expect(html).toContain('<html');
    expect(html).toContain('</html>');
    expect(html).toContain('<head>');
    expect(html).toContain('</head>');
    expect(html).toContain('<body>');
    expect(html).toContain('</body>');
  });

  test('contains exactly one <script> and one </script> tag', () => {
    const openCount = (html.match(/<script>/g) || []).length;
    const closeCount = (html.match(/<\/script>/g) || []).length;
    expect(openCount).toBe(1);
    expect(closeCount).toBe(1);
  });

  // ──────────────────────────────
  //  JAVASCRIPT SYNTAX VALIDITY
  // ──────────────────────────────

  test('embedded JavaScript has no syntax errors', () => {
    const script = extractScript(html);
    // vm.Script constructor throws SyntaxError if code is invalid
    expect(() => new vm.Script(script, { filename: 'visualizer-inline.js' })).not.toThrow();
  });

  // ──────────────────────────────
  //  NO DUPLICATE CODE BLOCKS
  // ──────────────────────────────

  test('nodeEls declaration appears exactly once', () => {
    const script = extractScript(html);
    const matches = script.match(/const nodeEls\s*=/g) || [];
    expect(matches.length).toBe(1);
  });

  test('selectNode function is defined exactly once', () => {
    const script = extractScript(html);
    const matches = script.match(/function selectNode\s*\(/g) || [];
    expect(matches.length).toBe(1);
  });

  test('"Object.entries(LO.pos).forEach" for node rendering appears exactly once', () => {
    const script = extractScript(html);
    // The node rendering loop iterates LO.pos entries
    const matches = script.match(/Object\.entries\(LO\.pos\)\.forEach/g) || [];
    // One for node rendering
    expect(matches.length).toBe(1);
  });

  test('sidebarBuild function is defined exactly once', () => {
    const script = extractScript(html);
    const matches = script.match(/function sidebarBuild\s*\(/g) || [];
    expect(matches.length).toBe(1);
  });

  // ──────────────────────────────
  //  REQUIRED FEATURES PRESENT
  // ──────────────────────────────

  test('contains ICON_URL mapping', () => {
    const script = extractScript(html);
    expect(script).toContain('const ICON_URL=');
  });

  test('contains iconUrlOf function', () => {
    const script = extractScript(html);
    expect(script).toContain('function iconUrlOf(');
  });

  test('contains BOUNDARY_TYPES and METADATA_SERVICES', () => {
    const script = extractScript(html);
    expect(script).toContain('BOUNDARY_TYPES');
    expect(script).toContain('METADATA_SERVICES');
  });

  test('contains sg-meta, iam-meta, subnet-meta zone handling', () => {
    const script = extractScript(html);
    expect(script).toContain("'sg-meta'");
    expect(script).toContain("'iam-meta'");
    expect(script).toContain("'subnet-meta'");
  });

  test('selectNode displays SG metadata in detail panel', () => {
    const script = extractScript(html);
    expect(script).toContain('securityGroups');
    expect(script).toContain('SecurityGroup');
  });

  test('selectNode displays IAM metadata in detail panel', () => {
    const script = extractScript(html);
    expect(script).toContain('iamRoles');
    expect(script).toContain("nn.service==='IAM'");
  });

  // ──────────────────────────────
  //  SIDEBAR
  // ──────────────────────────────

  test('sidebar uses iconUrlOf for icon rendering', () => {
    const script = extractScript(html);
    // sidebarBuild should call iconUrlOf
    expect(script).toContain('iconUrlOf(n)');
  });

  test('sidebar ri.innerHTML is properly closed', () => {
    const script = extractScript(html);
    // Ensure innerHTML assignment has opening and closing quotes/template
    const riInner = script.match(/ri\.innerHTML='[^;]+;/g) || [];
    expect(riInner.length).toBeGreaterThan(0);
    riInner.forEach(line => {
      // Each assignment should have balanced quotes
      const singleQuotes = (line.match(/'/g) || []).length;
      expect(singleQuotes % 2).toBe(0);
    });
  });

  // ──────────────────────────────
  //  TEMPLATE SWITCHER & UPLOAD
  // ──────────────────────────────

  test('contains template selector initialization', () => {
    const script = extractScript(html);
    expect(script).toContain("fetch('/api/templates')");
  });

  test('contains file upload handling', () => {
    const script = extractScript(html);
    expect(script).toContain("fetch('/api/upload'");
  });

  // ──────────────────────────────
  //  LEGEND TOGGLE
  // ──────────────────────────────

  test('contains legend toggle logic', () => {
    const script = extractScript(html);
    expect(script).toContain('lgdToggle');
    expect(script).toContain('lgdBody');
  });

  // ──────────────────────────────
  //  INTERACTION (PAN/ZOOM)
  // ──────────────────────────────

  test('contains zoom controls', () => {
    const script = extractScript(html);
    expect(script).toContain('applyTx');
    expect(script).toContain("getElementById('zi')");
    expect(script).toContain("getElementById('zo')");
    expect(script).toContain("getElementById('zf')");
  });

  // ──────────────────────────────
  //  NO OLD / BROKEN PATTERNS
  // ──────────────────────────────

  test('no remnants of old icoOf function', () => {
    expect(html).not.toMatch(/\bicoOf\b/);
  });

  test('no language toggle (switch-lang)', () => {
    expect(html).not.toContain('switch-lang');
  });

  test('no Japanese text', () => {
    // Check for common Japanese characters (hiragana/katakana range)
    expect(html).not.toMatch(/[\u3040-\u309F\u30A0-\u30FF]/);
  });

  test('no vpc-sg zone reference', () => {
    const script = extractScript(html);
    expect(script).not.toContain("'vpc-sg'");
  });

  // ──────────────────────────────
  //  DATA JSON VALIDITY
  // ──────────────────────────────

  test('NODES JSON is valid and contains expected resources', () => {
    const script = extractScript(html);
    const m = script.match(/const NODES=(\[[\s\S]*?\]);/);
    expect(m).toBeTruthy();
    const nodes = JSON.parse(m![1]);
    expect(Array.isArray(nodes)).toBe(true);
    expect(nodes.length).toBe(10);
    expect(nodes.map((n: any) => n.id).sort()).toEqual(
      ['MyEIP', 'MyLambda', 'MyLogGroup', 'MyRole', 'MyRouteTable', 'MySG', 'MyTable', 'MyVpc', 'PrivateSubnet1', 'PublicSubnet1']
    );
  });

  test('EDGES JSON is valid and contains expected dependencies', () => {
    const script = extractScript(html);
    const m = script.match(/const EDGES=(\[[\s\S]*?\]);/);
    expect(m).toBeTruthy();
    const edges = JSON.parse(m![1]);
    expect(Array.isArray(edges)).toBe(true);
    expect(edges.length).toBe(5);
  });

  test('I18N JSON is valid and contains required keys', () => {
    const script = extractScript(html);
    const m = script.match(/const I18N=(\{[\s\S]*?\});/);
    expect(m).toBeTruthy();
    const i18n = JSON.parse(m![1]);
    expect(i18n.securityGroups).toBe('Security Groups');
    expect(i18n.iamRoles).toBe('IAM Roles');
    expect(i18n.type).toBeTruthy();
    expect(i18n.service).toBeTruthy();
  });

  // ──────────────────────────────
  //  RUNTIME: esc() function defined
  // ──────────────────────────────

  test('inline JS defines an esc() function for HTML escaping', () => {
    const script = extractScript(html);
    expect(script).toMatch(/function esc\s*\(/);
  });

  test('esc() properly escapes HTML special characters at runtime', () => {
    const script = extractScript(html);
    // Extract the esc function definition and evaluate it
    const escMatch = script.match(/function esc\s*\([^)]*\)\s*\{[^}]+\}/);
    expect(escMatch).toBeTruthy();
    // Evaluate in a sandbox
    const sandbox: Record<string, unknown> = {};
    vm.runInNewContext(escMatch![0] + '; result = esc("<b>foo&bar</b>");', sandbox);
    expect(sandbox.result).toBe('&lt;b&gt;foo&amp;bar&lt;/b&gt;');
  });

  // ──────────────────────────────
  //  RUNTIME: classify + sidebar
  // ──────────────────────────────

  // ──────────────────────────────
  //  DETAIL_TYPES FILTERING
  // ──────────────────────────────

  test('DETAIL_TYPES set is defined for infrastructure plumbing resources', () => {
    const script = extractScript(html);
    expect(script).toContain('const DETAIL_TYPES=new Set(');
    // Should include EIP, RouteTable, and other infrastructure wiring types
    expect(script).toContain('AWS::EC2::EIP');
    expect(script).toContain('AWS::EC2::RouteTable');
    expect(script).toContain('AWS::EC2::Route');
    expect(script).toContain('AWS::Logs::LogGroup');
    expect(script).toContain('AWS::Lambda::Permission');
    expect(script).toContain('AWS::ApiGateway::Method');
    expect(script).toContain('AWS::ElasticLoadBalancingV2::Listener');
    expect(script).toContain('AWS::ECS::TaskDefinition');
  });

  test('detail resources are classified into detail zone (hidden from diagram)', () => {
    const script = extractScript(html);
    // classify() should assign detail resources to 'detail' zone
    expect(script).toContain("assign(n,'detail')");
  });

  test('detail zone is in sidebar ZORD and ZLBL', () => {
    const script = extractScript(html);
    expect(script).toContain("'detail'");
    // ZLBL should have a label for the detail zone
    expect(script).toMatch(/'detail'\s*:/); 
  });

  test('classify assigns resources to correct zones (not only pub)', () => {
    const script = extractScript(html);
    // Run classify in a sandboxed context with mock DOM
    // We can verify by checking that GROUPS is built and has multiple zones
    // The classify function should assign Lambda to 'sls', IAM to 'iam-meta', etc.
    expect(script).toContain("assign(n,'sls')");
    expect(script).toContain("assign(n,'sg-meta')");
    expect(script).toContain("assign(n,'iam-meta')");
    expect(script).toContain("assign(n,'subnet-meta')");
    expect(script).toContain("assign(n,'vpc-box')");
    expect(script).toContain("assign(n,'mgmt')");
    expect(script).toContain("assign(n,'priv')");
  });

  test('selectNode populates detail panel (dpTb and dpP)', () => {
    const script = extractScript(html);
    expect(script).toContain("getElementById('dpTb').innerHTML=h");
    expect(script).toContain("getElementById('dpP').textContent=JSON.stringify(n.properties");
  });

  test('desel function is defined and hides detail panel', () => {
    const script = extractScript(html);
    expect(script).toMatch(/function desel\s*\(/);
    expect(script).toContain("getElementById('dp').classList.remove('vis')");
  });

  // ──────────────────────────────
  //  SIDEBAR CLICK → DETAIL PANEL FOR HIDDEN NODES
  // ──────────────────────────────

  test('selectNode shows detail panel even when nodeEls[id] is missing (hidden nodes)', () => {
    const script = extractScript(html);
    // selectNode should NOT bail out with "if(!ne)return;" before showing the detail panel.
    // It should separate the SVG highlighting (which needs nodeEls) from the detail panel display.
    // After `const ne=nodeEls[id]`, the detail panel code (dp.classList.add('vis'), dpTb, dpP)
    // must NOT be inside a block that is skipped when ne is falsy.
    //
    // Strategy: check that the detail-panel population (`getElementById('dp').classList.add('vis')`)
    // is NOT guarded by the `if(!ne)return;` early-exit.
    // The code after `const ne=nodeEls[id];if(!ne)return;` should not include the detail panel logic.
    // Instead the flow should be: optional SVG highlight → always show detail if NODES has the id.

    // Find the selectNode function body
    const fnMatch = script.match(/function selectNode\(id\)\{([\s\S]*?)(?:\nfunction |\ndw\.)/);
    expect(fnMatch).toBeTruthy();
    const body = fnMatch![1];

    // The detail panel code must exist
    expect(body).toContain("getElementById('dp').classList.add('vis')");
    expect(body).toContain("getElementById('dpTb').innerHTML=h");

    // The pattern "const ne=nodeEls[id];if(!ne)return;" should NOT appear
    // (it makes hidden nodes fail to show detail).
    // Instead, the SVG highlight should be conditional, and detail panel should always run.
    expect(body).not.toMatch(/const ne=nodeEls\[id\];\s*if\(!ne\)\s*return/);
  });

  // ──────────────────────────────
  //  VPC / SUBNET CLICKABLE IN DIAGRAM
  // ──────────────────────────────

  test('VPC boundary box has a click handler calling selectNode', () => {
    const script = extractScript(html);
    // The VPC rendering section should attach a click event to select the VPC node.
    // Look for a click handler near the VPC box rendering.
    // The VPC group node IDs come from GROUPS['vpc-box'].
    expect(script).toMatch(/vpc.*addEventListener\('click'|vpcG.*click|vpcClick/i);
  });

  test('Subnet zone boundaries have click handlers', () => {
    const script = extractScript(html);
    // Subnet nodes should have clickable badges rendered inside zone rects.
    // The code accesses subnetsByZone and creates click handlers for each subnet.
    expect(script).toContain("GROUPS['subnet-meta']");
    expect(script).toMatch(/subnetsByZone[\s\S]*?addEventListener\('click'/);
  });

  // ──────────────────────────────
  //  SUBNET HIERARCHY IN VPC ZONES
  // ──────────────────────────────

  test('subnets are rendered as labeled badges inside VPC zone rects', () => {
    const script = extractScript(html);
    // Subnet badges should be drawn inside each zone rect (pub/priv),
    // showing the subnet name and CIDR. They appear within the zone, NOT just
    // as tabs on the VPC header.
    // The rendering code should iterate subnet-meta nodes and place them
    // inside the zone they belong to (pub zone for public subnets, priv for private).
    expect(script).toMatch(/subnetsByZone|snByZone|zoneSubs/);
  });

  test('classify identifies public vs private subnets for zone-level grouping', () => {
    const script = extractScript(html);
    // The pub/priv subnet set identification already exists in classify(),
    // but subnets themselves should be accessible per zone for rendering.
    // The buildLayout should pass subnet info into vpcRects data.
    expect(script).toContain('pubSub');
    expect(script).toContain('privSub');
    // Layout should carry subnet data per zone  
    expect(script).toMatch(/subs|subnets/i);
  });
});
