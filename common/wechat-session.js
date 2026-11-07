import { api, getToken, setToken, getSessionRevision } from './api.js'
import { setAudience } from './session.js'

import { requirePrivacyConsent } from './privacy.js'

let pendingLogin = null

function authError(message, code) {
	const error = new Error(message)
	error.qicaiHandled = true
	error.code = code
	return error
}

export function hasCustomerSession(audience) {
	const profile = uni.getStorageSync('qc_profile') || {}
	return Boolean(getToken() && (!audience || profile.audience === audience))
}

export function isWechatMiniProgram() {
	let available = false
	// #ifdef MP-WEIXIN
	available = true
	// #endif
	return available
}

// Each attempt owns a new, single-use wx.login code. Never cache a code after
// a 404: a subsequent enterprise registration must obtain a new code.
export function ensureWechatSession({ audience = 'consumer', owner, isCurrent = () => true, registration, force = false } = {}) {
	try { requirePrivacyConsent() } catch (error) { return Promise.reject(error) }
	if (!isCurrent()) return Promise.reject(authError('页面已离开，请重新操作', 'STALE_LOGIN'))
	if (!force && !registration && hasCustomerSession(audience)) return Promise.resolve(uni.getStorageSync('qc_profile'))
	if (!isWechatMiniProgram()) return Promise.reject(authError('请在微信小程序中继续，或使用已有账号登录。', 'WECHAT_UNAVAILABLE'))
	if (pendingLogin) {
		if (pendingLogin.owner === owner && pendingLogin.audience === audience && pendingLogin.registration === Boolean(registration)) return pendingLogin.promise
		return Promise.reject(authError('上一项登录正在结束，请稍后重试', 'LOGIN_BUSY'))
	}
	const revision = getSessionRevision()
	const current = () => isCurrent() && getSessionRevision() === revision
	const assertCurrent = () => { if (!current()) throw authError('账号或页面已变化，请重新操作', 'STALE_LOGIN') }
	const flight = { owner, audience, registration: Boolean(registration), promise: null }
	flight.promise = (async () => {
		try {
			assertCurrent()
			const code = await new Promise((resolve, reject) => uni.login({
				provider: 'weixin', timeout: 12000,
				success(result) { result.code ? resolve(result.code) : reject(authError('微信未返回登录凭证，请重试', 'WECHAT_LOGIN_FAILED')) },
				fail() { reject(authError('微信登录未完成，请重试', 'WECHAT_LOGIN_FAILED')) }
			}))
			assertCurrent()
			const result = registration
				? await api.wechatBusinessRegister({ ...registration, code })
				: await api.wechatLogin({ code, audience })
			assertCurrent()
			if (!result?.token || result.profile?.audience !== audience) throw authError('登录身份与当前入口不一致，请重新登录', 'INVALID_SESSION')
			uni.setStorageSync('qc_profile', result.profile)
			setAudience(result.profile.audience)
			setToken(result.token)
			return result.profile
		} catch (error) { assertCurrent(); throw error }
		finally { if (pendingLogin === flight) pendingLogin = null }
	})()
	pendingLogin = flight
	return flight.promise
}
