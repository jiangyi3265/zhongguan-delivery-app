import { requirePrivacyConsent } from './privacy.js'
// Coordinates are GCJ-02 as returned by the WeChat native location picker.
export function canChooseLocation() {
	let supported = false
	// #ifdef MP-WEIXIN
	supported = true
	// #endif
	return supported
}

export function hasDeliveryLocation(value = {}) {
	const latitude = value.deliveryLatitude, longitude = value.deliveryLongitude, name = value.deliveryLocationName
	return typeof latitude === 'number' && typeof longitude === 'number' && Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180 && typeof name === 'string' && Boolean(name.trim()) && name.length <= 120
}

export function canAddDeliveryLocation(order = {}) {
	return Boolean(order.id) && order.deliveryLatitude == null && order.deliveryLongitude == null && order.deliveryLocationName == null
		&& ['PENDING_PAYMENT', 'PENDING_SHIPMENT', 'ASSIGNED', 'PICKED_UP', 'IN_DELIVERY'].includes(order.status)
		&& ['NOT_REQUIRED', 'NO_PAYMENT_REQUIRED', 'UNPAID', 'PAID'].includes(order.paymentStatus)
}

function hint(title) { uni.showToast({ title, icon: 'none' }) }

async function authorizeLocationPrivacy() {
	// #ifdef MP-WEIXIN
	if (typeof wx === 'undefined' || typeof wx.requirePrivacyAuthorize !== 'function') { hint('请更新微信后使用地图选点'); return false }
	return new Promise(resolve => wx.requirePrivacyAuthorize({ success: () => resolve(true), fail: () => { hint('需同意隐私保护指引后使用地图选点'); resolve(false) } }))
	// #endif
	return false
}

export async function chooseDeliveryLocation(initial = {}) {
	requirePrivacyConsent()
	if (!canChooseLocation()) { hint('请在微信小程序中选择导航地点'); return null }
	try {
	if (!await authorizeLocationPrivacy()) return null
	return await new Promise(resolve => uni.chooseLocation({
		...(hasDeliveryLocation(initial) ? { latitude: Number(initial.deliveryLatitude), longitude: Number(initial.deliveryLongitude) } : {}),
		success(result) {
			const location = { deliveryLatitude: result.latitude, deliveryLongitude: result.longitude, deliveryLocationName: String(result.name || '').trim(), address: String(result.address || '').trim() }
			if (!hasDeliveryLocation(location)) { hint('地点信息不完整，请重新选择'); resolve(null); return }
			// Match the stored DECIMAL scale without converting the GCJ-02 system.
			location.deliveryLatitude = Number(location.deliveryLatitude.toFixed(7)); location.deliveryLongitude = Number(location.deliveryLongitude.toFixed(7))
			resolve(location)
		},
		fail(error) {
			if (!/cancel/i.test(error.errMsg || '')) hint(/auth|permission|deny/i.test(error.errMsg || '') ? '位置权限未开启，请在微信设置中授权后重试' : '选择地点失败，请重试')
			resolve(null)
		}
	}))
	} catch { hint('选择地点失败，请重试'); return null }
}

export async function openDeliveryLocation(order = {}) {
	if (!hasDeliveryLocation(order)) { hint('请联系客户在订单详情补选导航地点'); return false }
	if (!canChooseLocation()) { hint('请在微信小程序中打开地图导航'); return false }
	try { return await new Promise(resolve => uni.openLocation({
		latitude: Number(order.deliveryLatitude), longitude: Number(order.deliveryLongitude), name: order.deliveryLocationName,
		address: order.deliveryAddress || '', scale: 18,
		success: () => resolve(true),
		fail(error) { if (!/cancel/i.test(error.errMsg || '')) hint('暂时无法打开地图，请重试或联系客户'); resolve(false) }
	})) } catch { hint('暂时无法打开地图，请重试或联系客户'); return false }
}
