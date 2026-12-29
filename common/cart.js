// Only selection and identifying labels are persisted. The server quotes each checkout.
export function cartKey(profile) {
	if (!['consumer', 'business'].includes(profile?.audience) || !Number.isSafeInteger(Number(profile.id)) || Number(profile.id) <= 0) return ''
	return 'qc_cart_' + profile.audience + '_' + profile.id
}

export function pendingCartKey(profile) {
	const key = cartKey(profile)
	return key ? key + '_pending' : ''
}

export function readCart(profile) {
	const key = cartKey(profile)
	if (!key) return []
	const stored = uni.getStorageSync(key)
	if (!Array.isArray(stored)) return []
	const seen = new Set()
	return stored.filter(row => {
		if (!Number.isSafeInteger(row?.productId) || row.productId < 1 || seen.has(row.productId) ||
			!Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 9999) return false
		seen.add(row.productId)
		return true
	}).slice(0, 50)
}

export function saveCart(profile, lines) {
	const key = cartKey(profile)
	if (!key) throw new Error('请重新登录后购买')
	if (lines.length > 50) throw new Error('购物车最多可放 50 种商品')
	const saved = lines.map(({ productId, name, sku, quantity, selected, stamp }) => ({
		productId, name, sku, quantity, selected: !!selected, stamp: stamp || Date.now() + '-' + Math.random()
	}))
	try {
		uni.setStorageSync(key, saved)
	} catch {
		throw new Error('购物车保存失败，请检查本机存储空间')
	}
	uni.$emit('qc-cart-change')
	return saved
}

export function addToCart(profile, product) {
	const lines = readCart(profile)
	const productId = Number(product.id)
	if (!Number.isSafeInteger(productId) || productId <= 0 || product.campaignId) throw new Error('请重新选择普通商品')
	const old = lines.find(line => line.productId === productId)
	const quantity = (old?.quantity || 0) + 1
	if (!(quantity <= Math.min(9999, Number(product.stock)))) throw new Error('已达可购数量')
	const item = { productId, quantity, selected: true, name: product.name, sku: product.sku }
	if (old) Object.assign(old, item, { stamp: '' })
	else lines.unshift(item)
	saveCart(profile, lines)
	uni.showToast({ title: '已加入购物车', icon: 'success' })
}

export function quoteCart(lines, products) {
	const lookup = new Map(products.map(product => [Number(product.id), product]))
	return lines.map(line => {
		const product = lookup.get(line.productId)
		const reason = !product ? '商品已下架' : !(Number(product.stock) > 0) ? '暂时缺货'
			: line.quantity > product.stock ? '库存仅剩 ' + product.stock + ' ' + product.unit
			: product.price == null || !(Number(product.price) >= 0) ? '价格已变动，请刷新' : ''
		return { ...line, product, reason, amount: reason ? 0 : Math.round(Number(product.price) * 100) * line.quantity }
	})
}

export function selectedCart(profile) {
	return readCart(profile).filter(line => line.selected)
}

export function sameSelection(profile, quoted) {
	const live = selectedCart(profile)
	return live.length === quoted.length && live.every((line, index) => {
		const previous = quoted[index]
		return previous.productId === line.productId && previous.quantity === line.quantity && previous.stamp === line.stamp
	})
}

// A retry may complete after a shopper has edited or re-added the same SKU.
export function clearOrderedCart(profile, snapshot, orderedItems) {
	if (!snapshot?.length || !Array.isArray(orderedItems)) return
	// A delayed original submission can win a retry that was re-quoted with other items.
	const completed = snapshot.filter(old => orderedItems.some(item =>
		Number(item.productId) === old.productId && Number(item.quantity) === old.quantity))
	const live = readCart(profile)
	const remaining = live.filter(line => !completed.some(old => old.productId === line.productId &&
		old.quantity === line.quantity && old.stamp === line.stamp))
	if (live.length !== remaining.length) saveCart(profile, remaining)
}
