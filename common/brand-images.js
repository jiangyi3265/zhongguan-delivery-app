import { getApiBaseUrl } from './api.js'
export function brandImage(value = '') {
	if (/^\/static\/brands\/pps-(icon|intro)\.jpg$/.test(value)) return value
	if (/^\/qicai\/mobile\/catalog\/images\/[a-f0-9]{64}\.jpg$/.test(value)) return getApiBaseUrl().replace(/\/qicai\/mobile\/?$/, '') + value
	return ''
}
