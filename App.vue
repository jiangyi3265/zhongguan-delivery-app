<script>
	import { startNotices, stopNotices } from './common/notices.js'
	export default {
		onLaunch() {},
		onShow() { startNotices() },
		onHide() { stopNotices() }
	}
</script>

<style>
	page {
		--forest-950: #26331f;
		--forest-800: #46573b;
		--forest-700: #536448;
		--forest-100: #dfe8d9;
		--sand-300: #e3bf99;
		--sand-100: #f2e0cc;
		--paper: #fbf6ed;
		--canvas: #f4eee4;
		--ink: #20261c;
		--muted: #777a70;
		--line: #d9cfbe;
		--success: #438656;
		--danger: #b84c43;
		background: #f4eee4;
		background: oklch(95.5% 0.014 75);
		color: #20261c;
		font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
		font-size: 28rpx;
	}

	view, text, image, input, textarea, button { box-sizing: border-box; }
	button::after { border: 0; }
	.page { min-height: 100vh; background: var(--paper); padding-bottom: calc(160rpx + env(safe-area-inset-bottom)); }
	.page--canvas { background: var(--canvas); }
	.section { padding: 30rpx 28rpx 0; }
	.section-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20rpx; }
	.section-title { font-size: 34rpx; font-weight: 700; letter-spacing: -0.5rpx; }
	.section-link, .muted { color: var(--muted); }
	.panel { background: #fffaf2; border: 1rpx solid var(--line); border-radius: 20rpx; box-shadow: 0 10rpx 28rpx rgba(56, 49, 38, 0.055); }
	.field-label { display: block; margin: 28rpx 0 12rpx; font-size: 26rpx; font-weight: 650; }
	.field { height: 88rpx; padding: 0 24rpx; border: 1rpx solid var(--line); border-radius: 14rpx; background: #fffaf2; font-size: 28rpx; }
	.textarea { width: 100%; min-height: 156rpx; padding: 22rpx 24rpx; border: 1rpx solid var(--line); border-radius: 16rpx; background: #fffaf2; font-size: 27rpx; }
	.btn { display: flex; align-items: center; justify-content: center; height: 92rpx; margin: 0; padding: 0 32rpx; border-radius: 16rpx; font-size: 29rpx; font-weight: 700; line-height: 1; }
	.btn--primary { background: var(--forest-800); color: #fffdf8; }
	.btn--secondary { background: var(--sand-100); color: var(--forest-950); }
	.btn--outline { background: transparent; color: var(--forest-800); border: 1rpx solid var(--forest-700); }
	.btn[disabled] { opacity: .46; }
	.fixed-action { position: fixed; z-index: 30; left: 0; right: 0; bottom: 0; display: flex; gap: 16rpx; padding: 18rpx 28rpx calc(18rpx + env(safe-area-inset-bottom)); background: rgba(251, 246, 237, .97); border-top: 1rpx solid var(--line); }
	.fixed-action .btn { flex: 1; }
	.divider { height: 1rpx; background: var(--line); }
	.price { color: var(--forest-950); font-size: 38rpx; font-weight: 800; font-variant-numeric: tabular-nums; }
	.price__unit { font-size: 22rpx; font-weight: 550; }
	.row { display: flex; align-items: center; }
	.between { justify-content: space-between; }
	.grow { flex: 1; min-width: 0; }
	.strong { font-weight: 700; }
	.safe-spacer { height: calc(32rpx + env(safe-area-inset-bottom)); }
	/* #ifdef H5 */
	/* This app has no use for uni-app's offscreen external shadow-image preload. */
	body::after { content: none; animation: none; }
	/* #endif */
</style>
