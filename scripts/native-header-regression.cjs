const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const appRoot = path.resolve(__dirname, '..'), dir = path.resolve(process.env.QICAI_EVIDENCE_DIR || path.join(appRoot, '../tmp/storefront-20261017/frontend/native-header-source'));
fs.mkdirSync(dir, { recursive: true });
const source = fs.readFileSync(path.join(appRoot, 'components/AppHeader.vue'), 'utf8');
const results = [];
function script(platform) { return source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\/\/ #ifdef MP-WEIXIN\r?\n([\s\S]*?)\/\/ #endif/g, (_, part) => platform === 'MP-WEIXIN' ? part : '').replace('export default', 'globalThis.component ='); }
function render(uni, platform = 'MP-WEIXIN') {
 const context = vm.createContext({ uni, getCurrentPages: () => [] }); vm.runInContext(script(platform), context);
 const component = context.component, state = component.data();
 for (const [key, getter] of Object.entries(component.computed)) Object.defineProperty(state, key, { get: getter.bind(state) });
 return { state, mounted: () => component.mounted.call(state) };
}
function test(name, run) { try { run(); results.push({ name, passed: true }) } catch (error) { results.push({ name, passed: false, error: error.stack }) } }
for (const metrics of [{ status: 59, width: 393, menu: { top: 64, height: 32, left: 294 } }, { status: 24, width: 360, menu: { top: 28, height: 32, left: 265 } }]) {
 test(`native ${metrics.width}px / status ${metrics.status}px leaves menu and status clear`, () => {
  const { state } = render({ getWindowInfo: () => ({ statusBarHeight: metrics.status, windowWidth: metrics.width }), getMenuButtonBoundingClientRect: () => metrics.menu });
  assert.equal(state.nativeLayout.status, metrics.status); assert.ok(parseFloat(state.nativeHeaderStyle.height) >= metrics.menu.top + metrics.menu.height + 4);
  assert.equal(state.nativeSideStyle.top, metrics.status + 'px'); assert.equal(state.nativeBackStyle.height, '44px'); assert.ok(metrics.width - state.nativeLayout.inset <= metrics.menu.left - 8); assert.equal(state.nativeTitleStyle.width, `calc(100% - ${state.nativeLayout.inset * 2}px)`); assert.equal(state.nativeHeaderStyle.boxSizing, 'border-box');
 });
}
test('older native API fallback supplies status when newer window metrics unavailable', () => {
 const { state } = render({ getWindowInfo: () => ({ statusBarHeight: 0, windowWidth: 375 }), getSystemInfoSync: () => ({ statusBarHeight: 44 }), getMenuButtonBoundingClientRect: () => ({ top: 48, height: 32, left: 278 }) }); assert.equal(state.nativeLayout.status, 44); assert.equal(state.nativeHeaderStyle.height, '88px');
});
test('safe-area top is used when status and legacy API absent', () => {
 const { state } = render({ getWindowInfo: () => ({ safeArea: { top: 59 }, windowWidth: 393 }) }); assert.equal(state.nativeLayout.status, 59); assert.equal(state.nativeHeaderStyle.height, '103px');
});
test('menu rectangle alone places content below native menu', () => {
 const { state } = render({ getMenuButtonBoundingClientRect: () => ({ top: 64, height: 32, left: 294 }) }); assert.equal(state.nativeLayout.status, 56); assert.equal(state.nativeHeaderStyle.height, '104px');
 assert.equal(state.nativeTitleStyle.position, 'absolute'); assert.equal(state.nativeTitleStyle.left, '56px'); assert.ok(parseFloat(state.nativeTitleStyle.left) + parseFloat(state.nativeTitleStyle.width) <= 294 - 8);
});
test('missing or throwing native APIs reserve conservative 64+44px and stay finite', () => {
 for (const uni of [{}, { getWindowInfo() { throw Error('unavailable') }, getSystemInfoSync() { throw Error('unavailable') }, getMenuButtonBoundingClientRect() { throw Error('unavailable') } }]) {
  const { state } = render(uni); assert.equal(state.nativeHeaderStyle.height, '108px'); assert.equal(state.nativeLayout.status, 64); assert.equal(state.nativeLayout.inset, 96);
 }
});
test('mounted remeasurement replaces initial zero-menu fallback with actual geometry', () => {
 let ready = false; const ui = render({ getWindowInfo: () => ({ statusBarHeight: 59, windowWidth: 393 }), getMenuButtonBoundingClientRect: () => ready ? { top: 64, height: 32, left: 294 } : { top: 0, height: 0, left: 0 } });
 assert.equal(ui.state.nativeLayout.inset, 96); ready = true; ui.mounted(); assert.equal(ui.state.nativeLayout.inset, 107); assert.ok(parseFloat(ui.state.nativeHeaderStyle.height) >= 100);
});
test('H5 makes no native calls and applies no geometry overrides', () => {
 const { state } = render(new Proxy({}, { get() { throw Error('H5 touched native API') } }), 'H5'); assert.equal(state.nativeLayout, null); assert.equal(Object.keys(state.nativeHeaderStyle).length, 0); assert.equal(Object.keys(state.nativeTitleStyle).length, 0);
});
test('MP template excludes hand-drawn capsule while H5 retains existing capsule', () => {
 const template = source.match(/<template>([\s\S]*?)<\/template>/)[1]; const compiled = template.replace(/<!-- #ifndef MP-WEIXIN -->[\s\S]*?<!-- #endif -->/g, ''); assert.doesNotMatch(compiled, /header__capsule/); assert.match(template, /header__capsule/);
});
const { parse, compileScript, compileTemplate } = require(path.join(appRoot, 'node_modules/@vue/compiler-sfc'));
test('actual AppHeader script and template compile under Vue SFC parser', () => { const parsed = parse(source, { filename: 'AppHeader.vue' }); assert.equal(parsed.errors.length, 0); compileScript(parsed.descriptor, { id: 'header' }); assert.equal(compileTemplate({ source: parsed.descriptor.template.content, filename: 'AppHeader.vue', id: 'header' }).errors.length, 0) });
const report = { at: new Date().toISOString(), scope: 'Actual AppHeader source VM/SFC with synthetic metrics, not native/H5 visual proof', sourceSha256: crypto.createHash('sha256').update(source).digest('hex'), results };
fs.writeFileSync(path.join(dir, 'native-header-results.json'), JSON.stringify(report, null, 2));
for (const result of results) console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.name}${result.error ? '\n' + result.error : ''}`);
if (results.some(result => !result.passed)) process.exitCode = 1;
