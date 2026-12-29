// Actual Vue page scripts with controlled API/uni doubles. This is a VM test,
// not evidence of browser rendering, WeChat devices or the real login provider.
import fs from 'node:fs/promises'
import path from 'node:path'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const appRoot = path.resolve(import.meta.dirname, '..')
const evidence = path.resolve(process.env.QICAI_EVIDENCE_DIR || path.join(appRoot, '../tmp/storefront-20261017/frontend/page-vm'))
const results = []
const locationSource = (await fs.readFile(path.join(appRoot, 'common/location.js'), 'utf8')).replace(/^import .+$/gm, '').replace(/\bexport\s+/g, '')
const fulfillmentSource = (await fs.readFile(path.join(appRoot, 'common/fulfillment.js'), 'utf8')).replace(/\bexport\s+/g, '')
const cartSource = (await fs.readFile(path.join(appRoot, 'common/cart.js'), 'utf8')).replace(/\bexport\s+/g, '')
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
const flush = () => new Promise(resolve => setImmediate(resolve))
const handled = message => Object.assign(new Error(message), { qicaiHandled: true })

async function page(file, overrides = {}) {
	const source = await fs.readFile(path.join(appRoot, file), 'utf8')
	const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'globalThis.definition =')
	const storage = new Map([['qc_customer_token', 'original'], ['qc_profile', { id: 1, audience: 'consumer', status: 'ACTIVE' }]])
	const navigation = [], toasts = [], ticks = [], state = { revision: 0 }
	const uni = { $emit() {}, getStorageSync: key => storage.get(key), setStorageSync: (key, value) => storage.set(key, value), removeStorageSync: key => storage.delete(key), showToast: value => toasts.push(value), navigateTo: value => navigation.push(value.url), redirectTo: value => navigation.push(value.url), reLaunch: value => navigation.push(value.url) }
	const audiences = { consumer: { short: 'C端', name: '个人用户' }, business: { short: 'B端', name: '企业采购' }, courier: { short: '配送端' } }
	const context = { uni, setTimeout, clearTimeout, setInterval: (...args) => setInterval(...args).unref(), clearInterval, console, ...Object.fromEntries(['CartIcon', 'ImagePreview', 'ConsumerPrice', 'WarehousePicker', 'ArrivalNotice', 'PickupCode', 'BrandShelf', 'AppHeader', 'ProductThumb', 'StatusTag', 'BuyerTabbar', 'InfoRow', 'CustomerAccess', 'ConsumerStorefront','ShopCover'].map(key => [key, {}])),
		audiences, getAudience: () => 'consumer', getAudienceMeta: () => audiences.consumer, setAudience: value => { storage.set('qc_audience', value); return value },
		getToken: () => storage.get('qc_customer_token') || '', getSessionRevision: () => state.revision,
		setToken: value => { state.revision++; storage.set('qc_customer_token', value) },
		productKind: () => 'box', statusText: value => value === 'PENDING' ? '审核中' : value, paymentText: () => '', paymentExpired: () => false,
		formatPrice: value => Number(value).toFixed(2), getProductPrice: product => product.price || 0,
		businessHomeTarget: () => '', groupSummary: () => '', requirePrivacyConsent() {}, refreshStoreFeatures: async()=>{}, requirePurchasing: async()=>true, getPaymentArrivalOffer: async()=>null, groupTime: String, api: {}, ensureWechatSession: async () => ({ id: 1, audience: 'consumer' }), hasCustomerSession: audience => Boolean(storage.get('qc_customer_token') && storage.get('qc_profile')?.audience === audience), payForOrder: async () => {}, ...overrides }
	context.api.forwardWarehouses ||= async()=>[]
	vm.createContext(context); vm.runInContext(fulfillmentSource,context,{filename:'common/fulfillment.js'}); vm.runInContext(cartSource, context, { filename: 'common/cart.js' }); vm.runInContext(locationSource, context, { filename: 'common/location.js' })
	// Existing session/quote cases run as H5. Payment lifecycle cases below explicitly
	// select native capability and supply an already selected synthetic location.
	context.canChooseLocation = overrides.canChooseLocation || (() => false)
	vm.runInContext(script, context, { filename: file })
	const definition = context.definition
	const instance = { purchaseEnabled:true, privacyGranted:true, ...definition.data?.(), $refs: {}, $nextTick: callback => ticks.push(callback) }
	for (const [name, method] of Object.entries(definition.methods || {})) instance[name] = method.bind(instance)
	for (const [name, getter] of Object.entries(definition.computed || {})) Object.defineProperty(instance, name, { get: getter.bind(instance) })
	return { instance, definition, context, state, storage, navigation, toasts, ticks, call: (name, ...args) => definition[name]?.call(instance, ...args) }
}
async function test(name, run) { try { await run(); results.push({ name, passed: true }) } catch (error) { results.push({ name, passed: false, error: error.stack }) } }
const checkoutProfile = { id: 1, audience: 'consumer', authMethod: 'WECHAT', status: 'ACTIVE', contactName: null, phone: null, address: null }
const checkoutApi = extra => ({ forwardWarehouses:async()=>[{id:1,version:0,name:'验收仓',address:'隔离验收地址'}], product: async () => ({ id: 3, price: 12.5, stock: 9 }), profile: async () => checkoutProfile, coupons: async () => [], ...extra })
function fillCheckout(instance) { instance.selectedWarehouseId=1; instance.selectedWarehouseVersion=0; instance.contactName = '  收货人  '; instance.contactPhone = '18800001234'; instance.deliveryAddress = '  隔离验收地址  '; if (instance.nativeLocation) instance.deliveryLocation = { deliveryLatitude: 31.2304, deliveryLongitude: 121.4737, deliveryLocationName: '隔离模拟导航点' } }

function foodCatalog() {
	// The public API is ordered by the administrator, not by category id.
	const state = { foods: [{id: 8, name: '虾类'}, {id: 2, name: '肉类'}], scopes: [], requests: [] }
	const api = {
		hasGroupBuys: async () => false,
		catalogFoodCategories: async () => state.foods,
		catalogBrands: async q => { state.scopes.push(q.foodCategoryId); return [{id: 33}] },
		catalogCategories: async () => assert.fail('Retail must not request the horizontal category filter'),
		catalogProducts: async q => {
			state.scopes.push(q.foodCategoryId); state.requests.push({ ...q })
			return { rows: [{ id: q.foodCategoryId }], total: 27, pageNum: q.pageNum }
		}
	}
	return { state, api }
}

await test('retail selects food and brand from the left only and scopes search, paging, reset and back', async () => {
	const { state, api } = foodCatalog()
	const { instance: shop } = await page('components/ConsumerStorefront.vue', { api })
	await shop.load()
	assert.equal(shop.foodCategoryId, 8); assert.equal(shop.showBrands, false)
	assert.deepEqual(state.scopes, [8, 8])
	await shop.search('虾'); await shop.changePage(1)
	assert.equal(state.requests.at(-1).pageNum, 2)
	assert.equal(state.requests.at(-1).keyword, '虾')
	assert.ok(state.scopes.every(id => id === 8))
	state.scopes.length = 0
	await shop.selectFood(2)
	assert.equal(shop.showBrands, true); assert.equal(shop.pageNum, 1); assert.equal(shop.keyword, '')
	await shop.selectBrand(33); await shop.search('牛肉')
	assert.deepEqual(state.requests.at(-1), { keyword: '牛肉', brandId: 33, foodCategoryId: 2, pageNum: 1, pageSize: 20 })
	await shop.reset(); await shop.selectFood(null); await shop.load()
	assert.equal(shop.showBrands, false); assert.equal(shop.foodCategoryId, 2)
	assert.deepEqual(state.requests.at(-1), { keyword: '', brandId: null, foodCategoryId: 2, pageNum: 1, pageSize: 20 })
	assert.ok(state.scopes.every(id => id === 2))
	assert.ok(state.requests.every(q => !('category' in q)))
})

await test('hidden food falls back without old filters, no visible foods never fetch the full catalog', async () => {
	const { state, api } = foodCatalog()
	const { instance: shop } = await page('components/ConsumerStorefront.vue', { api })
	await shop.load(); await shop.selectFood(2); await shop.selectBrand(33)
	await shop.search('肉'); await shop.changePage(1)
	state.foods = state.foods.slice(0, 1)
	await shop.load()
	assert.deepEqual(state.requests.at(-1), { keyword: '', brandId: null, foodCategoryId: 8, pageNum: 1, pageSize: 20 })
	assert.equal(shop.showBrands, false)
	state.scopes.length = 0; state.foods = []
	await shop.load(); await shop.reset()
	assert.equal(shop.foodCategoryId, null); assert.equal(shop.total, 0); assert.equal(shop.loading, false)
	assert.equal(shop.products.length + shop.brands.length, 0)
	assert.deepEqual(state.scopes, [])
})

await test('slow previous food response cannot overwrite a newer category or fill an empty first category', async () => {
	const { state, api } = foodCatalog()
	const delayed = deferred(), normal = api.catalogProducts
	api.catalogProducts = q => q.foodCategoryId === 8 ? delayed.promise : normal(q)
	const { instance: shop } = await page('components/ConsumerStorefront.vue', { api })
	const previous = shop.load(); await flush()
	await shop.selectFood(2)
	delayed.resolve({ rows: [{ id: 8 }], total: 1, pageNum: 1 }); await previous
	assert.equal(shop.foodCategoryId, 2); assert.equal(shop.products[0].id, 2)
	state.scopes.length = 0
	api.catalogProducts = async q => { state.scopes.push(q.foodCategoryId); return { rows: [], total: 0, pageNum: 1 } }
	await shop.selectFood(8)
	assert.equal(shop.products.length, 0); assert.equal(shop.total, 0)
	assert.deepEqual(state.scopes, [8, 8])
})

await test('root storefront waits for mount, skips hidden tick, and reloads once on re-entry', async () => {
	const p = await page('pages/index/index.vue'); let loads = 0, cancels = 0
	p.instance.$refs.storefront = { load() { loads++ }, cancel() { cancels++ } }
	p.call('onShow'); p.call('onHide'); p.ticks.shift()(); assert.equal(loads, 0); assert.equal(cancels, 1)
	p.call('onShow'); p.ticks.shift()(); assert.equal(loads, 1); p.call('onUnload'); assert.equal(cancels, 2)
})
await test('retail detail passes page ownership guard and prevents navigation after hide', async () => {
	const d = deferred(); let options
	const p = await page('pages/catalog/product.vue', { ensureWechatSession: input => { options = input; return d.promise } })
	p.instance.product = { id: 3, stock: 9 }; const request = p.instance.continuePurchase(); await flush(); assert.equal(options.audience, 'consumer'); assert.equal(options.isCurrent(), true)
	p.call('onHide'); assert.equal(options.isCurrent(), false); d.resolve({ id: 2 }); await request; assert.deepEqual(p.navigation, [])
})
await test('H5 purchase failure offers existing consumer login retaining exact SKU', async () => {
	const p = await page('pages/catalog/product.vue', { ensureWechatSession: async () => { throw Object.assign(handled('请在微信小程序中继续'), { code: 'WECHAT_UNAVAILABLE' }) } })
	p.instance.product = { id: 37, stock: 2 }; await p.instance.continuePurchase(); assert.match(p.instance.authMessage, /微信小程序/); assert.deepEqual(p.navigation, [])
	p.instance.existingLogin(); assert.equal(p.navigation[0], '/pages/auth/login?audience=consumer&productId=37')
})
await test('password login cannot overwrite a newer session even while its page remains visible', async () => {
	const d = deferred(); const p = await page('pages/auth/login.vue', { api: { login: () => d.promise } })
	p.call('onLoad', { audience: 'consumer', productId: '37' }); p.instance.phone = '18800001234'; p.instance.password = 'password123'
	const request = p.instance.login(); p.context.setToken('new-session'); p.storage.set('qc_profile', { id: 9, audience: 'business' }); d.resolve({ token: 'late-session', profile: { id: 2, audience: 'consumer' } }); await request
	assert.equal(p.storage.get('qc_customer_token'), 'new-session'); assert.equal(p.storage.get('qc_profile').id, 9); assert.deepEqual(p.navigation, [])
})
await test('personal password login lands in the scoped storefront, without changing business or cart destinations', async () => {
	for (const [audience, returnTo, expected] of [
		['consumer', '', '/pages/index/index?retail=1'],
		['business', '', '/pages/buyer/home'],
		['consumer', 'cart', '/pages/buyer/cart'],
		['consumer', 'orders', '/pages/buyer/orders'],
		['consumer', 'profile', '/pages/buyer/profile']
	]) {
		const p = await page('pages/auth/login.vue', { api: { login: async () => ({ token: 'test', profile: { audience, status: 'ACTIVE' } }) } })
		p.call('onLoad', { audience, returnTo })
		p.instance.phone = '18800001234'; p.instance.password = 'password123'
		await p.instance.login()
		assert.deepEqual(p.navigation, [expected])
	}
})
await test('personal sessions on old buyer home links leave before loading any unscoped catalog', async () => {
	for (const focus of ['', 'category']) {
		let requests = 0
		const p = await page('pages/buyer/home.vue', { api: {
			profile: async () => ({ audience: 'consumer', status: 'ACTIVE' }),
			catalogBrands: async () => { requests++; return [] },
			products: async () => { requests++; return [] }
		} })
		p.call('onLoad', { focus }); await p.call('onShow')
		assert.deepEqual(p.navigation, ['/pages/index/index?retail=1' + (focus ? '&focus=category' : '')])
		assert.equal(requests, 0)
	}
})
await test('a hidden buyer page never redirects a late personal profile response', async () => {
	const pending = deferred()
	const p = await page('pages/buyer/home.vue', { api: { profile: () => pending.promise } })
	const loading = p.call('onShow'); p.call('onHide')
	pending.resolve({ audience: 'consumer', status: 'ACTIVE' }); await loading
	assert.deepEqual(p.navigation, [])
})
await test('business buyers still see their dashboard and procurement prices', async () => {
	const p = await page('pages/buyer/home.vue', { api: {
		profile: async () => ({ audience: 'business', status: 'ACTIVE' }),
		catalogBrands: async () => [], catalogCategories: async () => [],
		products: async () => ({ rows: [{ id: 3, price: 19 }], total: 1, pageNum: 1 }),
		orders: async () => ({ total: 2 }), coupons: async () => []
	} })
	await p.call('onShow')
	assert.deepEqual(p.navigation, []); assert.equal(p.instance.audience, 'business')
	assert.equal(p.instance.products[0].price, 19); assert.equal(p.instance.summary[2].value, 2)
})
await test('password page entry does not mutate current identity and successful SKU login opens checkout', async () => {
	const p = await page('pages/auth/login.vue', { api: { login: async () => ({ token: 'trusted', profile: { id: 2, audience: 'consumer' } }) } })
	p.storage.set('qc_audience', 'business'); p.call('onLoad', { audience: 'consumer', productId: '37' }); assert.equal(p.storage.get('qc_audience'), 'business')
	p.instance.phone = '18800001234'; p.instance.password = 'password123'; await p.instance.login(); assert.equal(p.navigation[0], '/pages/buyer/checkout?id=37'); assert.equal(p.storage.get('qc_audience'), 'consumer')
})
await test('first WeChat customer can load blank recipient details but cannot submit missing or invalid contacts', async () => {
	let creates = 0; const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ createOrder: async () => { creates++ } }) }); await p.call('onLoad', { id: 3 })
	assert.equal(p.instance.contactName, ''); assert.equal(p.instance.contactPhone, ''); assert.equal(p.instance.deliveryAddress, '')
	await p.instance.submit(); p.instance.contactName = '收货人'; p.instance.contactPhone = '123'; await p.instance.submit(); p.instance.contactPhone = '18800001234'; await p.instance.submit()
	assert.equal(creates, 0); assert.equal(p.toasts.length, 3); assert.match(p.toasts[0].title, /姓名/); assert.match(p.toasts[1].title, /联系电话/); assert.match(p.toasts[2].title, /请选择前置仓/)
	p.instance.selectedWarehouseId=1; await p.instance.submit(); assert.match(p.toasts[3].title, /地址/); assert.equal(creates, 0)
})
await test('uncertain submission preserves original key and receipt even if stale form fields change', async () => {
	const payloads = []; const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ createOrder: async payload => { payloads.push(payload); throw handled('网络暂不可用') } }) }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance)
	await p.instance.submit(); await p.instance.submit(); assert.equal(payloads[0].idempotencyKey, payloads[1].idempotencyKey)
	assert.equal(payloads[0].contactName, '收货人'); assert.equal(payloads[0].contactPhone, '18800001234'); assert.equal(payloads[0].deliveryAddress, '隔离验收地址')
	p.instance.contactName = '另一收货人'; await p.instance.submit(); assert.equal(payloads[2].idempotencyKey, payloads[1].idempotencyKey)
	p.instance.contactPhone = '18800001235'; await p.instance.submit(); assert.equal(payloads[3].idempotencyKey, payloads[2].idempotencyKey)
	p.instance.deliveryAddress = '另一隔离地址'; await p.instance.submit(); assert.equal(payloads[4].idempotencyKey, payloads[3].idempotencyKey)
	for (const payload of payloads) { assert.equal(payload.contactName, '收货人'); assert.equal(payload.contactPhone, '18800001234'); assert.equal(payload.deliveryAddress, '隔离验收地址'); assert.equal(payload.expectedUnitPrice, '12.50'); assert.equal(payload.expectedPayableAmount, '12.50') }
})
await test('reload resolves committed unknown order before reading changed or deleted product; never opens payment', async () => {
	const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ createOrder: async () => { throw handled('响应丢失') } }) }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance); p.instance.quantity = 2; await p.instance.submit()
	const pending = p.storage.get('qc_pending_order_1_3'); assert.equal(pending.payload.quantity, 2); let payments = 0, products = 0
	const q = await page('pages/buyer/checkout.vue', { api: checkoutApi({ product: async () => { products++; throw handled('已下架') }, orderBySubmission: async key => { assert.equal(key, pending.idempotencyKey); return { id: 91, paymentStatus: 'UNPAID' } } }), payForOrder: async () => { payments++ } })
	q.storage.set('qc_pending_order_1_3', pending); await q.call('onLoad', { id: 3 })
	assert.equal(products, 0); assert.equal(payments, 0); assert.equal(q.storage.has('qc_pending_order_1_3'), false); assert.deepEqual(q.navigation, ['/pages/buyer/orders'])
})
await test('legacy unknown payload requires fresh quote confirmation and retains quantity coupon and key', async () => {
	let sent; const pending = { idempotencyKey: 'persisted-key', fingerprint: JSON.stringify({ productId: 3, quantity: 2, customerCouponId: 8, contactName: '原联系人', contactPhone: '18800001234', deliveryAddress: '原地址' }) }
	const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ coupons: async () => [{ customerCouponId: 8, claimStatus: 'AVAILABLE', discountAmount: 5, thresholdAmount: 20 }], orderBySubmission: async () => null, createOrder: async body => { sent = body; return { id: 92, paymentStatus: 'UNPAID' } } }), payForOrder: async () => { throw new Error('Recovery must not start payment') } }); p.storage.set('qc_pending_order_1_3', pending); await p.call('onLoad', { id: 3 })
	assert.equal(p.instance.pendingSubmission.idempotencyKey, 'persisted-key'); await p.instance.retrySubmission()
	assert.equal(sent, undefined); assert.equal(p.instance.confirmationSubmission.idempotencyKey, 'persisted-key'); assert.equal(p.instance.total, '20.00'); p.instance.selectWarehouse(p.instance.warehousePoints[0]); await p.instance.submit()
	assert.equal(sent.quantity, 2); assert.equal(sent.customerCouponId, 8); assert.equal(sent.contactName, '原联系人'); assert.equal(sent.idempotencyKey, 'persisted-key'); assert.equal(sent.expectedUnitPrice, '12.50'); assert.equal(sent.expectedPayableAmount, '20.00'); assert.deepEqual(p.navigation, ['/pages/buyer/orders'])
})
await test('definitive price conflict refreshes quote preserves receipt and requires another submit', async () => {
	let creates = 0, price = 12.5; const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ product: async () => ({ id: 3, price, stock: 9 }), createOrder: async () => { creates++; price = 15; throw Object.assign(handled('价格已变化'), { status: 409 }) } }) }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance); await p.instance.submit()
	assert.equal(creates, 1); assert.equal(p.instance.unitPrice, '15.00'); assert.equal(p.instance.contactName, '  收货人  '); assert.equal(p.instance.submitted, false); assert.equal(p.instance.pendingSubmission, null); assert.equal(p.storage.has('qc_pending_order_1_3'), false)
})
await test('unknown request then rejected retry permits fresh confirmation with SAME key across reload', async () => {
	const bodies = []; let price = 12.5
	const api = checkoutApi({ product: async () => ({ id: 3, price, stock: 9 }), orderBySubmission: async () => null, createOrder: async body => { bodies.push(body); if (bodies.length === 1) throw handled('网络失败'); if (bodies.length === 2) throw Object.assign(handled('价格已变化'), { status: 409 }); return { id: 93, paymentStatus: 'UNPAID' } } })
	const p = await page('pages/buyer/checkout.vue', { api }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance); p.instance.quantity = 2; await p.instance.submit(); price = 15; await p.instance.retrySubmission()
	assert.equal(p.instance.pendingSubmission, null); assert.equal(p.instance.unitPrice, '15.00'); assert.equal(p.instance.quantity, 2); assert.equal(bodies.length, 2)
	const saved = p.storage.get('qc_pending_order_1_3'); assert.equal(saved.reconfirm, true)
	const q = await page('pages/buyer/checkout.vue', { api, payForOrder: async () => { throw new Error('Recovered flow cannot auto-pay') } }); q.storage.set('qc_pending_order_1_3', saved); await q.call('onLoad', { id: 3 }); q.instance.selectWarehouse({ ...q.instance.warehousePoints[0], address: '重新确认地址' }); await q.instance.submit()
	assert.equal(new Set(bodies.map(b => b.idempotencyKey)).size, 1); assert.equal(bodies[2].quantity, 2); assert.equal(bodies[2].expectedUnitPrice, '15.00'); assert.equal(bodies[2].expectedPayableAmount, '30.00'); assert.equal(bodies[2].deliveryAddress, '重新确认地址'); assert.deepEqual(q.navigation, ['/pages/buyer/orders']); assert.equal(q.storage.has('qc_pending_order_1_3'), false)
})
await test('late original order discovered before reconfirmation bypasses product and never pays', async () => {
	const pending = { idempotencyKey: 'late-original', uncertain: true, reconfirm: true, payload: { productId: 3, quantity: 2 } }; let products = 0
	const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ product: async () => { products++; throw handled('已删除') }, orderBySubmission: async () => ({ id: 94, paymentStatus: 'UNPAID' }) }), payForOrder: async () => { throw new Error('No auto-pay') } }); p.storage.set('qc_pending_order_1_3', pending); await p.call('onLoad', { id: 3 }); assert.equal(products, 0); assert.deepEqual(p.navigation, ['/pages/buyer/orders']); assert.equal(p.storage.has('qc_pending_order_1_3'), false)
})
await test('reconfirmation lookup failure cannot unlock submission under a new key', async () => {
	let creates = 0; const pending = { idempotencyKey: 'lookup-failed', uncertain: true, reconfirm: true, payload: { productId: 3, quantity: 2 } }
	const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ orderBySubmission: async () => { throw handled('网络失败') }, createOrder: async () => { creates++ } }) }); p.storage.set('qc_pending_order_1_3', pending); await p.call('onLoad', { id: 3 }); await p.instance.submit(); assert.equal(creates, 0); assert.equal(p.storage.get('qc_pending_order_1_3').idempotencyKey, 'lookup-failed'); assert(p.instance.error)
})
await test('confirmed order while checkout hidden does not start payment; re-entry opens existing order list', async () => {
	const d = deferred(); let payments = 0; const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ createOrder: () => d.promise }), payForOrder: async () => { payments++ } }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance)
	const request = p.instance.submit(); p.call('onHide'); d.resolve({ id: 71, paymentStatus: 'UNPAID' }); await request
	assert.equal(payments, 0); assert.deepEqual(p.navigation, []); assert.equal(p.storage.has('qc_pending_order_1_3'), false); assert.equal(p.instance.submitted, true)
	p.call('onShow'); assert.deepEqual(p.navigation, ['/pages/buyer/orders'])
})
await test('checkout interrupted initial load recovers on show and discards old result', async () => {
	const d = deferred(); let loads = 0
	const p = await page('pages/buyer/checkout.vue', { api: checkoutApi({ product: () => ++loads === 1 ? d.promise : Promise.resolve({ id: 3, price: 25, stock: 9 }) }) })
	const old = p.call('onLoad', { id: 3 }); await flush(); assert.equal(loads, 1); p.call('onHide'); await p.call('onShow'); d.resolve({ id: 3, price: 12.5, stock: 1 }); await old
	assert.equal(loads, 2); assert.equal(p.instance.loaded, true); assert.equal(p.instance.product.price, 25); assert.equal(p.instance.product.stock, 9); assert.equal(p.instance.loading, false)
	fillCheckout(p.instance); p.call('onHide'); await p.call('onShow'); assert.equal(loads, 2); assert.equal(p.instance.contactName, '  收货人  ')
})
await test('native payment hide/show can finish and navigate, but leaving for another page cannot', async () => {
	for (const returns of [true, false]) {
		const payment = deferred(); const p = await page('pages/buyer/checkout.vue', { canChooseLocation: () => true, api: checkoutApi({ createOrder: async () => ({ id: 71, paymentStatus: 'UNPAID' }) }), payForOrder: () => payment.promise }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance)
		const request = p.instance.submit(); await flush(); p.call('onHide'); if (returns) p.call('onShow'); payment.resolve({paymentStatus:'PAID'}); await request
		assert.deepEqual(p.navigation, returns ? ['/pages/buyer/orders'] : []); assert.equal(p.instance.submitted, true)
	}
})
await test('checkout account switch during payment never navigates into old order list', async () => {
	const payment = deferred(); const p = await page('pages/buyer/checkout.vue', { canChooseLocation: () => true, api: checkoutApi({ createOrder: async () => ({ id: 71, paymentStatus: 'UNPAID' }) }), payForOrder: () => payment.promise }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance)
	const request = p.instance.submit(); await flush(); p.context.setToken('other'); payment.resolve({paymentStatus:'PAID'}); await request; assert.deepEqual(p.navigation, [])
})
await test('payment cancellation preserves created unpaid order and returns to order list', async () => {
	const p = await page('pages/buyer/checkout.vue', { canChooseLocation: () => true, api: checkoutApi({ createOrder: async () => ({ id: 71, paymentStatus: 'UNPAID' }) }), payForOrder: async () => { throw handled('支付已取消') } }); await p.call('onLoad', { id: 3 }); fillCheckout(p.instance); await p.instance.submit()
	assert.equal(p.instance.submitted, true); assert.equal(p.storage.has('qc_pending_order_1_3'), false); assert.deepEqual(p.navigation, ['/pages/buyer/orders'])
})
await test('enterprise blocked login stops registration and points to administrator', async () => {
	const p = await page('pages/auth/business.vue', { ensureWechatSession: async () => { throw Object.assign(handled('账号当前不可登录'), { status: 403 }) } }); p.instance.showForm = true; await p.instance.login()
	assert.equal(p.instance.blocked, true); assert.equal(p.instance.showForm, false); assert.match(p.instance.message, /联系管理员/); assert.deepEqual(p.navigation, [])
})
await test('enterprise form forwards all five trimmed fields and displays PENDING without opening prices', async () => {
	let auth; const p = await page('pages/auth/business.vue', { ensureWechatSession: async input => { auth = input; return { id: 7, audience: 'business', status: 'PENDING' } } })
	p.instance.form = { companyName: ' 隔离企业 ', contactName: ' 联系人 ', phone: '18800001234', taxId: '123456789012345678', address: ' 隔离地址 ' }; await p.instance.register()
	assert.equal(auth.audience, 'business'); assert.equal(auth.registration.companyName, '隔离企业'); assert.equal(auth.registration.contactName, '联系人'); assert.equal(auth.registration.phone, '18800001234'); assert.equal(auth.registration.taxId, '123456789012345678'); assert.equal(auth.registration.address, '隔离地址'); assert.equal(p.instance.profile.status, 'PENDING'); assert.deepEqual(p.navigation, [])
})
await test('profile tolerates first WeChat null contacts and PENDING B never requests coupons', async () => {
	let couponCalls = 0; const p = await page('pages/buyer/profile.vue', { api: { profile: async () => ({ id: 7, audience: 'business', status: 'PENDING' }), coupons: async () => { couponCalls++; return [] } } }); await p.call('onShow')
	assert.equal(p.instance.formatPhone(null), ''); assert.equal(p.instance.profile.status, '审核中'); assert.equal(couponCalls, 0); assert.equal(p.storage.get('qc_profile').status, 'PENDING')
})
await test('order page discards hidden response and accepts fresh re-entry data', async () => {
	const first = deferred(); let requests = 0; const p = await page('pages/buyer/orders.vue', { api: { orders: () => ++requests === 1 ? first.promise : Promise.resolve({ rows: [{ id: 2, status: 'COMPLETED' }], total: 1 }) } })
	const old = p.call('onShow'); p.call('onHide'); await p.call('onShow'); first.resolve({ rows: [{ id: 1, status: 'UNPAID' }], total: 1 }); await old
	assert.equal(requests, 2); assert.equal(p.instance.orders.length, 1); assert.equal(p.instance.orders[0].id, 2); assert.equal(p.instance.loading, false)
})
await test('guest orders and profile avoid authenticated API calls', async () => {
	for (const file of ['pages/buyer/orders.vue', 'pages/buyer/profile.vue']) {
		let calls = 0; const p = await page(file, { api: { orders: async () => { calls++ }, profile: async () => { calls++ } } }); p.storage.delete('qc_customer_token'); await p.call('onShow'); assert.equal(calls, 0); assert.equal(p.instance.guest, true)
	}
})
await test('payment result query after leaving order page does not toast or reload hidden data', async () => {
	const d = deferred(); let reloads = 0; const p = await page('pages/buyer/orders.vue', { api: { paymentStatus: () => d.promise, orders: async () => { reloads++; return { rows: [], total: 0 } } } }); p.instance.pageActive = true
	const request = p.instance.queryPayment({ id: 71 }); p.call('onHide'); d.resolve({ paymentStatus: 'PAID' }); await request
	assert.equal(reloads, 0); assert.equal(p.toasts.length, 0); assert.equal(p.instance.paying, null)
})
await test('order payment completion cannot reload a newly switched customer session', async () => {
	const d = deferred(); let reloads = 0; const p = await page('pages/buyer/orders.vue', { api: { orders: async () => { reloads++; return { rows: [], total: 0 } } }, payForOrder: () => d.promise }); p.instance.pageActive = true
	const request = p.instance.pay({ id: 71 }); p.context.setToken('other'); d.resolve(); await request; assert.equal(reloads, 0); assert.equal(p.toasts.length, 0)
})

await test('cart scopes, merged quantities, stock limits and concurrent edits', async () => {
	const {context:c} = await page('pages/buyer/checkout.vue')
	const sku={id:4,stock:2,name:'海虾',sku:'SEA'}
	const customer={audience:'consumer',id:1}
	c.addToCart(customer,sku); c.addToCart(customer,sku)
	assert.equal(c.readCart(customer).length,1)
	assert.equal(c.readCart(customer)[0].quantity,2)
	assert.equal(c.readCart({...customer,id:2}).length,0)
	assert.equal(c.readCart({audience:'business',id:1}).length,0)
	assert.throws(()=>c.addToCart(customer,sku),/数量/)
	assert.throws(()=>c.addToCart(customer,{...sku,campaignId:55}),/普通商品/)
	assert.throws(()=>c.saveCart(customer,Array(51).fill({})),/50/)
	const selected=c.selectedCart(customer)
	c.saveCart(customer,[]); c.addToCart(customer,sku); c.addToCart(customer,sku)
	assert.equal(c.sameSelection(customer,selected),false)
	c.clearOrderedCart(customer,selected,selected)
	assert.equal(c.readCart(customer).length,1)
	c.clearOrderedCart(customer,c.selectedCart(customer),[{productId:7,quantity:2}])
	assert.equal(c.readCart(customer).length,1)
	assert.ok(c.quoteCart(selected,[])[0].reason)
	assert.ok(c.quoteCart(selected,[{...sku,stock:1}])[0].reason)
})
await test('cart checkout retries the same priced items after network loss and keeps unselected goods', async () => {
	const attempts=[],prices=[{id:3,price:12.2,stock:5},{id:4,price:0.1,stock:20}]
	const api=checkoutApi({
		cartProducts:async()=>({rows:prices}),orderBySubmission:async()=>null,
		createOrder:async body=>{attempts.push(body); if(attempts.length===1) throw handled('断网');return {id:150,paymentStatus:'UNPAID',items:body.items} }
	})
	const p=await page('pages/buyer/checkout.vue',{api,payForOrder:async()=>{throw new Error('Never pay automatically on retry')}})
	const c=p.context
	c.saveCart(checkoutProfile,[{productId:3,quantity:2,selected:true},{productId:4,quantity:3,selected:true},{productId:5,quantity:1,selected:false}])
	await p.call('onLoad',{cart:'1'})
	fillCheckout(p.instance)
	assert.equal(p.instance.total,'24.70')
	await p.instance.submit()
	assert.equal(c.readCart(checkoutProfile).length,3)
	assert.equal(attempts[0].items.length,2)
	assert.equal(attempts[0].items[1].expectedUnitPrice,'0.10')
	assert.equal(attempts[0].expectedPayableAmount,'24.70')
	assert.equal(attempts[0].productId,undefined)
	await p.instance.retrySubmission()
	assert.deepEqual(attempts[0],attempts[1])
	assert.equal(c.readCart(checkoutProfile).length,1)
	assert.equal(c.readCart(checkoutProfile)[0].productId,5)
	assert.deepEqual(p.navigation,['/pages/buyer/orders'])
})
await test('cart checkout rejects mixed group links and detects edited cart before submit', async()=>{
	let creates=0
	const api=checkoutApi({ cartProducts:async()=>({rows:[{id:2,price:10,stock:2}]}),createOrder:async()=>{creates++} })
	const p=await page('pages/buyer/checkout.vue',{api})
	await p.call('onLoad',{cart:'1',campaignId:'8',warehouseId:'10',warehouseVersion:'0'})
	assert.equal(p.instance.invalidInvite,true)
	const q=await page('pages/buyer/checkout.vue',{api})
	q.context.saveCart(checkoutProfile,[{productId:2,quantity:1,selected:true}])
	await q.call('onLoad',{cart:'1'})
	fillCheckout(q.instance)
	q.context.saveCart(checkoutProfile,[])
	await q.instance.submit()
	assert.match(q.instance.error,/购物车已变化/)
	assert.equal(creates,0)
})

await fs.mkdir(evidence, { recursive: true })
await fs.writeFile(path.join(evidence, 'storefront-page-results.json'), JSON.stringify({ at: new Date().toISOString(), kind: 'Actual Vue source VM, synthetic API/device doubles; not browser/native/provider evidence', results }, null, 2))
for (const item of results) console.log(`${item.passed ? 'PASS' : 'FAIL'} ${item.name}${item.error ? '\n' + item.error : ''}`)
if (results.some(item => !item.passed)) process.exitCode = 1
