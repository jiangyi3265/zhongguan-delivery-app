import { api, getToken } from './api.js'
import { requirePurchasing } from './store-features.js'
import { requirePrivacyConsent } from './privacy.js'

export async function payForOrder(orderId) {
	requirePrivacyConsent()
	if (!await requirePurchasing()) { const error = new Error('在线购买暂未开放'); error.qicaiHandled = true; throw error }
	let available = false
	// #ifdef MP-WEIXIN
	available = true
	// #endif
	if (!available) {
		const error = new Error('请在微信小程序中完成支付')
		error.qicaiHandled = true
		uni.showToast({ title: error.message, icon: 'none' })
		throw error
	}
	const token = getToken()
	const currentAccount = () => {
		if (!token || token !== getToken()) {
			const error = new Error('账号已变化，请重新进入订单支付'); error.qicaiHandled = true
			uni.showToast({ title: error.message, icon: 'none' }); throw error
		}
	}
	currentAccount()
	const current = await api.paymentStatus(orderId)
	currentAccount()
	if (current.paymentStatus !== 'UNPAID') return current
	let login
	try { login = await new Promise((resolve, reject) => uni.login({ provider: 'weixin', success: resolve, fail: reject })) } catch (reason) {
		const error = new Error('微信授权失败，请重试'); error.qicaiHandled = true
		uni.showToast({ title: error.message, icon: 'none' }); throw error
	}
	currentAccount()
	await api.bindWechatIdentity({ code: login.code })
	currentAccount()
	const parameters = await api.wechatPrepay(orderId)
	currentAccount()
	try {
		await new Promise((resolve, reject) => uni.requestPayment({ ...parameters, success: resolve, fail: reject }))
	} catch (reason) {
		currentAccount()
		const state = await api.paymentStatus(orderId)
		currentAccount()
		if (state.paymentStatus === 'PAID') return state
		const error = new Error(reason.errMsg?.includes('cancel') ? '支付已取消，可在订单中继续支付' : '支付未确认，请在订单中查询或重试')
		error.qicaiHandled = true
		uni.showToast({ title: error.message, icon: 'none' })
		throw error
	}
	// Client success only triggers reconciliation with a verified provider transaction.
	let result
	for (let attempt = 0; attempt < 3; attempt++) {
		currentAccount()
		result = await api.paymentStatus(orderId)
		currentAccount()
		if (result.paymentStatus !== 'UNPAID') return result
		if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1000))
	}
	uni.showToast({ title: '支付结果确认中，请稍后查询支付结果', icon: 'none' })
	return result
}
