<template><text class="tag" :class="`tag--${tone}`">{{ text }}</text></template>
<script>export default { name: 'StatusTag', props: { text: { type: String, default: '' }, tone: { type: String, default: 'sand' } } }</script>
<style scoped>
.tag { display: inline-flex; align-items: center; height: 44rpx; padding: 0 18rpx; border-radius: 22rpx; font-size: 23rpx; font-weight: 650; }
.tag--sand { color: #76583b; background: #f2e0cc; }
.tag--green { color: #356c43; background: #dcebd9; }
.tag--dark { color: #fffdf8; background: var(--forest-800); }
.tag--muted { color: #6f716a; background: #ebe6dd; }
</style>
