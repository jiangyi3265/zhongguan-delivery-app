// Product images are managed in the admin; removing an image must not restore a bundled sample.
export function productImage(product = {}, apiBase = '') {
	const uploaded = String(product.imageUrl || '')
	if (/^\/qicai\/mobile\/catalog\/images\/[a-f0-9]{64}\.jpg$/.test(uploaded)) {
		return String(apiBase).replace(/\/qicai\/mobile\/?$/, '') + uploaded
	}
	return ''
}
