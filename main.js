import App from './App'
import PrivacyGate from './components/PrivacyGate.vue'
import PolicyLinks from './components/PolicyLinks.vue'
import { privacyState, hasPrivacyConsent } from './common/privacy.js'
import { storeFeatures, refreshStoreFeatures } from './common/store-features.js'

// #ifndef VUE3
import Vue from 'vue'
import './uni.promisify.adaptor'
Vue.config.productionTip = false
App.mpType = 'app'
const app = new Vue({
	...App
})
app.$mount()
// #endif

// #ifdef VUE3
import {
	createSSRApp
} from 'vue'
export function createApp() {
	const app = createSSRApp(App)
	hasPrivacyConsent()
	app.component('PrivacyGate', PrivacyGate)
	app.component('PolicyLinks', PolicyLinks)
	app.mixin({ computed: { purchaseEnabled() { return storeFeatures.purchaseEnabled }, privacyGranted() { return privacyState.accepted }, businessEntryVisible() { return storeFeatures.businessEntryVisible }, courierEntryVisible() { return storeFeatures.courierEntryVisible } }, onShow() { hasPrivacyConsent(); refreshStoreFeatures() } })
	app.config.errorHandler = (error) => {
		// API errors have already been shown with a recovery message. Do not treat
		// expected validation/network failures as unhandled Vue runtime errors.
		if (!error?.qicaiHandled) {
			console.error(error)
			uni.showToast({ title: '页面发生异常，请返回重试', icon: 'none' })
		}
	}
	return {
		app
	}
}
// #endif
