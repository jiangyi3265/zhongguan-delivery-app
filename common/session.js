const AUDIENCE_KEY = 'qc_audience'
export const audiences = {
	business: { key: 'business', short: 'B端', name: '企业采购', priceLabel: '企业专享价', greeting: '采购工作台' },
	consumer: { key: 'consumer', short: 'C端', name: '个人用户', priceLabel: '个人零售价', greeting: '品质生活馆' },
	courier: { key: 'courier', short: '配送端', name: '配送员', priceLabel: '配送任务', greeting: '配送工作台' }
}

export function isAudience(value) {
	return typeof value === 'string' && Object.prototype.hasOwnProperty.call(audiences, value)
}

export function setAudience(audience) {
	const safeAudience = isAudience(audience) ? audience : 'consumer'
	uni.setStorageSync(AUDIENCE_KEY, safeAudience)
	return safeAudience
}

export function getAudience() {
	const audience = uni.getStorageSync(AUDIENCE_KEY)
	return isAudience(audience) ? audience : 'consumer'
}

export function getAudienceMeta() {
	return audiences[getAudience()]
}

export function getProductPrice(product) {
	return Number(product?.price ?? 0)
}

export function formatPrice(value) {
	return Number(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
