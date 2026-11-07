import { hasCustomerSession } from './wechat-session.js'
import { hasPrivacyConsent } from './privacy.js'

// This selects a landing page only. The buyer page reloads the current profile
// and gets prices from the server; cached status never grants purchasing rights.
export function businessHomeTarget({ retail = false, focusCategory = false } = {}) {
	if (retail || !hasPrivacyConsent() || !hasCustomerSession('business')) return ''
	return '/pages/buyer/home' + (focusCategory ? '?focus=category' : '')
}
