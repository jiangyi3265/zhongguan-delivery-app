<template><ConsumerStorefront ref="storefront" :focus-category="focusCategory" :back="true" /></template>
<script>
import ConsumerStorefront from '../../components/ConsumerStorefront.vue'
export default {
 components: { ConsumerStorefront },
 data: () => ({ pageGeneration: 0, focusCategory: false }),
 onLoad(options) { this.focusCategory = options.focus === 'category' },
 onShow() { const generation = ++this.pageGeneration; this.$nextTick(() => { if (generation === this.pageGeneration) this.$refs.storefront?.load() }) },
 onHide() { this.pageGeneration++; this.$refs.storefront?.cancel() },
 onUnload() { this.pageGeneration++; this.$refs.storefront?.cancel() }
}
</script>
