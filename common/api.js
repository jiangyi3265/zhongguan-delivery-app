import { privacyHeaders, collectsInformation, requirePrivacyConsent, clearPrivacyConsent } from './privacy.js'

let platformDefaultBase = 'http://127.0.0.1:8082/qicai/mobile'
// #ifdef MP-WEIXIN
if (import.meta.env.PROD) platformDefaultBase = 'https://dingdan.uuok.top/qicai/mobile'
// #endif
// #ifdef H5
if (import.meta.env.PROD) platformDefaultBase = '/qicai/mobile'
// #endif
const DEFAULT_BASE_URL = import.meta.env.VITE_QICAI_API_BASE || platformDefaultBase
const CUSTOMER_TOKEN_KEY = 'qc_customer_token'
const COURIER_TOKEN_KEY = 'qc_courier_token'
let redirectingToLogin = false
let sessionRevision = 0
// #ifdef H5
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
	if (event.key === CUSTOMER_TOKEN_KEY || event.key === COURIER_TOKEN_KEY || event.key === null) {
		sessionRevision++
		uni.$emit?.('qicai-session-change', event.key === COURIER_TOKEN_KEY ? 'courier' : event.key === CUSTOMER_TOKEN_KEY ? 'customer' : undefined)
	}
})
// #endif

// Anonymous login requests also need an account-change boundary, including ABA
// changes where a previous token is restored while a request is still pending.
export function getSessionRevision() { return sessionRevision }

export function getApiBaseUrl() {
	// Production endpoints are fixed at build time. A stale development override
	// in local storage must not redirect production credentials to another host.
	return String((!import.meta.env.PROD && uni.getStorageSync('qc_api_base')) || DEFAULT_BASE_URL).replace(/\/$/, '')
}

export function getToken(role = 'customer') {
	return uni.getStorageSync(role === 'courier' ? COURIER_TOKEN_KEY : CUSTOMER_TOKEN_KEY) || ''
}

export function setToken(token, role = 'customer') {
	sessionRevision++
	uni.setStorageSync(role === 'courier' ? COURIER_TOKEN_KEY : CUSTOMER_TOKEN_KEY, token)
	uni.$emit?.('qicai-session-change', role)
}

export function clearToken(role = 'customer') {
	sessionRevision++
	uni.removeStorageSync(role === 'courier' ? COURIER_TOKEN_KEY : CUSTOMER_TOKEN_KEY)
	uni.$emit?.('qicai-session-change', role)
}

function expireSession(role, productId) {
	const profile = role === 'courier' ? null : uni.getStorageSync('qc_profile')
	clearToken(role)
	uni.removeStorageSync(role === 'courier' ? 'qc_courier_profile' : 'qc_profile')
	if (redirectingToLogin) return
	redirectingToLogin = true
	const returnProduct = role !== 'courier' && /^[1-9]\d{0,14}$/.test(String(productId || '')) ? `&productId=${productId}` : ''
	const loginUrl = profile?.authMethod === 'WECHAT'
		? profile.audience === 'business' ? '/pages/auth/business' : returnProduct ? `/pages/catalog/product?id=${productId}` : '/pages/index/index'
		: `/pages/auth/login?audience=${role === 'courier' ? 'courier' : (uni.getStorageSync('qc_audience') === 'business' ? 'business' : 'consumer')}${returnProduct}`
	uni.reLaunch({ url: loginUrl, complete() { setTimeout(() => { redirectingToLogin = false }, 500) } })
}

export function releaseProof(filePath) {
	if (String(filePath || '').startsWith('blob:') && typeof URL !== 'undefined') URL.revokeObjectURL(filePath)
}

function changedSessionError() {
	const error = new Error('账号已变化，请重新进入页面')
	error.qicaiHandled = true
	return error
}

function request(path, { method = 'GET', data, role = 'customer', anonymous = false, silent = false, loginProductId, redirectOnUnauthorized = true } = {}) {
	return new Promise((resolve, reject) => {
		if (collectsInformation(path, method)) requirePrivacyConsent()
		const header = { 'content-type': 'application/json', ...privacyHeaders() }
		const token = anonymous ? '' : getToken(role)
		const revision = getSessionRevision()
		if (token) header['X-Qicai-Token'] = token
		uni.request({
			url: `${getApiBaseUrl()}${path}`,
			method,
			data,
			header,
			timeout: 12000,
			success(response) {
				if (!anonymous && (revision !== getSessionRevision() || token !== getToken(role))) { reject(changedSessionError()); return }
				const body = response.data || {}
				if (response.statusCode >= 200 && response.statusCode < 300 && Number(body.code) === 200) {
					resolve(body.data)
					return
				}
				const error = new Error(body.msg || `请求失败（${response.statusCode}）`)
				error.qicaiHandled = true
				error.status = response.statusCode
				if (response.statusCode === 401 && !anonymous && redirectOnUnauthorized) {
					expireSession(role, loginProductId)
				}
				if (!silent) uni.showToast({ title: error.message, icon: 'none' })
				reject(error)
			},
			fail(reason) {
				if (!anonymous && (revision !== getSessionRevision() || token !== getToken(role))) { reject(changedSessionError()); return }
				const error = new Error(reason.errMsg?.includes('timeout') ? '网络请求超时，请稍后重试' : '无法连接服务，请检查网络')
				error.qicaiHandled = true
				if (!silent) uni.showToast({ title: error.message, icon: 'none' })
				reject(error)
			}
		})
	})
}

function query(params = {}) {
	const text = Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
		.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')
	return text ? `?${text}` : ''
}

export const api = {
	noticeSummary: (role = 'customer') => request('/notices/summary', { role, silent: true, redirectOnUnauthorized: false }),
	notices: (params, role = 'customer') => request(`/notices${query(params)}`, { role, silent: true }),
	readNotice: (id, role = 'customer') => request(`/notices/${id}/read`, { method: 'POST', role, silent: true }),
	deleteNotice: (id, role = 'customer') => request(`/notices/${id}`, { method: 'DELETE', role, silent: true }),
	readAllNotices: (throughId, role = 'customer') => request('/notices/read-all', { method: 'POST', data: { throughId }, role, silent: true }),
	wechatLogin: (data) => request('/auth/wechat/login', { method: 'POST', data, anonymous: true, silent: true }),
	wechatBusinessRegister: (data) => request('/auth/wechat/business-register', { method: 'POST', data, anonymous: true, silent: true }),
	requestSms: (data) => request('/auth/sms', { method: 'POST', data, anonymous: true }),
	register: (data) => request('/auth/register', { method: 'POST', data, anonymous: true }),
	login: (data) => request('/auth/login', { method: 'POST', data, anonymous: true, silent: true }),
	courierLogin: (data) => request('/courier/login', { method: 'POST', data, anonymous: true, silent: true }),
	logout: async (role = 'customer') => {
		const token = getToken(role), revision = getSessionRevision(); let cleared = false
		try { await request('/auth/session', { method: 'DELETE', role, silent: true }) } catch (error) { if (!error.qicaiHandled) throw error }
		finally { if (revision === getSessionRevision() && (!getToken(role) || token === getToken(role))) { clearToken(role); uni.removeStorageSync(role === 'courier' ? 'qc_courier_profile' : 'qc_profile'); cleared = true } }
		if (cleared) clearPrivacyConsent()
		return cleared
	},
	couponNotices: () => request('/coupon-notices', { silent: true }),
	readCouponNotice: (id) => request(`/coupon-notices/${id}/read`, { method: 'POST', silent: true }),
	profile: () => request('/profile'),
	updateProfile: (data) => request('/profile', { method: 'PUT', data }),
	catalogProducts: (params) => request(`/catalog/products${query(params)}`, { anonymous: true }),
	storeFeatures: () => request('/catalog/features', { anonymous: true, silent: true }),
	catalogBrands: (params) => request(`/catalog/brands${query(params)}`, { anonymous: true }),
	hasGroupBuys: () => request('/catalog/group-buys/available', { anonymous: true, silent: true }),
	groupBuys: (params = {}) => request(`/catalog/group-buys${query(params)}`, { anonymous: true, silent: true }),
	catalogFoodCategories: () => request('/catalog/food-categories', { anonymous: true }),
	forwardWarehouses: () => request('/catalog/forward-warehouses', { anonymous: true }),
	catalogCategories: (params) => request(`/catalog/categories${query(params)}`, { anonymous: true }),
	catalogProduct: (id) => request(`/catalog/products/${id}`, { anonymous: true }),
	products: (params) => request(`/products${query(params)}`),
	cartProducts: ids => request('/products/cart' + query({ ids: ids.join(',') })),
	product: (id) => request(`/products/${id}`, { loginProductId: id }),
	orders: (params) => request(`/orders${query(params)}`),
	arrivalSubscription: (id) => request(`/orders/${id}/arrival-subscription`, { silent: true }),
	subscribeArrival: (id, data) => request(`/orders/${id}/arrival-subscription`, { method: 'POST', data }),
	order: (id) => request(`/orders/${id}`),
	orderBySubmission: (idempotencyKey) => request(`/orders/submission${query({ idempotencyKey })}`),
	setOrderLocation: (id, data) => request(`/orders/${id}/location`, { method: 'PUT', data }),
	createOrder: (data) => request(data.fulfillmentMode === 'IN_STOCK' ? '/orders/in-stock' : '/orders', { method: 'POST', data }),
	bindWechatIdentity: (data) => request('/payments/wechat/identity', { method: 'POST', data }),
	wechatPrepay: (id) => request(`/orders/${id}/wechat-prepay`, { method: 'POST' }),
	paymentStatus: (id) => request(`/orders/${id}/payment`),
	receipt: (id, data) => request(`/orders/${id}/receipt`, { method: 'POST', data }),
	coupons: () => request('/coupons'),
	claimCoupon: (id) => request(`/coupons/${id}/claim`, { method: 'POST' }),
	courierTasks: (params) => request(`/courier/tasks${query(params)}`, { role: 'courier' }),
	courierTask: (id) => request(`/courier/tasks/${id}`, { role: 'courier' }),
	updateTask: (id, data) => request(`/courier/tasks/${id}/status`, { method: 'PUT', data, role: 'courier' }),
	resumeTask: (id, data) => request(`/courier/tasks/${id}/resume`, { method: 'POST', data, role: 'courier' }),
	courierAvailability: () => request('/courier/availability', { role: 'courier' }),
	setAvailability: (available) => request('/courier/availability', { method: 'PUT', data: { available }, role: 'courier' }),
	downloadProof(fileName, role = 'customer') {
		// Never send a session token to a URL supplied by an attachment record.
		if (!/^\/profile\/qicai-proof\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(png|jpg|jpeg|gif|webp|bmp)$/i.test(String(fileName))) return Promise.reject(new Error('凭证路径不正确'))
		const token = getToken(role), revision = getSessionRevision()
		return new Promise((resolve, reject) => uni.downloadFile({
			url: `${getApiBaseUrl().replace(/\/qicai\/mobile$/, '')}${fileName}`, header: { 'X-Qicai-Token': token }, timeout: 15000,
			success(response) {
				if (revision !== getSessionRevision() || token !== getToken(role)) { releaseProof(response.tempFilePath); reject(changedSessionError()); return }
				if (response.statusCode === 200 && response.tempFilePath) { resolve(response.tempFilePath); return }
				releaseProof(response.tempFilePath)
				if (response.statusCode === 401) expireSession(role)
				const error = new Error(response.statusCode === 401 ? '登录已过期，请重新登录' : '凭证暂时无法读取，请重试'); error.qicaiHandled = true; reject(error)
			},
			fail() { if (revision !== getSessionRevision() || token !== getToken(role)) { reject(changedSessionError()); return }; const error = new Error('凭证下载失败，请检查网络'); error.qicaiHandled = true; reject(error) }
		}))
	},
	uploadImages: async (paths, role = 'customer') => Promise.all(paths.map(path => api.uploadImage(path, role).then(file => file.fileName))),
	uploadImage(filePath, role = 'customer') {
		requirePrivacyConsent()
		const token = getToken(role), revision = getSessionRevision()
		return new Promise((resolve, reject) => uni.uploadFile({
			url: `${getApiBaseUrl()}/upload`, filePath, name: 'file', timeout: 15000,
			header: { 'X-Qicai-Token': token, ...privacyHeaders() },
			success(response) {
				if (revision !== getSessionRevision() || token !== getToken(role)) { reject(changedSessionError()); return }
				let body = {}
				try { body = JSON.parse(response.data || '{}') } catch {}
				if (response.statusCode === 201 && Number(body.code) === 200) resolve(body.data)
				else { const error = new Error(body.msg || '图片上传失败'); error.qicaiHandled = true; if (response.statusCode === 401) expireSession(role); uni.showToast({ title: error.message, icon: 'none' }); reject(error) }
			},
			fail() { if (revision !== getSessionRevision() || token !== getToken(role)) { reject(changedSessionError()); return } const error = new Error('图片上传失败，请检查网络'); error.qicaiHandled = true; uni.showToast({ title: error.message, icon: 'none' }); reject(error) }
		}))
	}
}

export function productKind(product = {}) {
	const value = `${product.category || ''}${product.name || product.productName || ''}`
	if (/纸/.test(value)) return 'paper'
	if (/油|箱/.test(value)) return 'box'
	return 'bottle'
}

export function statusText(status) {
	return ({ PENDING: '审核中', ACTIVE: '已启用', REJECTED: '未通过', DISABLED: '已停用', PENDING_PAYMENT: '待支付', PENDING_GROUP: '待成团', GROUP_FAILED: '拼团退款', PENDING_PICKUP: '请联系商家核对', PENDING_SHIPMENT: '待发货', ASSIGNED: '待取货', PICKED_UP: '待配送', IN_DELIVERY: '待收货', COMPLETED: '已签收', CANCELLED: '已取消', DELIVERED: '已送达', EXCEPTION: '异常' })[status] || status || '未知'
}

export function paymentText(status) { return ({ REFUND_REVIEW: '退款待审核', REFUNDING: '退款处理中', REFUNDED: '已退款', CLOSED: '支付已关闭' })[status] || '' }

export function paymentExpired(order = {}) { return order.paymentStatus === 'UNPAID' && Number(order.paymentExpiresAt) > 0 && Date.now() >= Number(order.paymentExpiresAt) }
