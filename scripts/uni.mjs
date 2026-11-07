import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { loadEnv } from 'vite'

const projectRoot = process.cwd()
const args = process.argv.slice(2)
const platformIndex = args.findIndex(value => value === '-p' || value === '--platform')
const platform = platformIndex >= 0 ? args[platformIndex + 1] : ''
if (args.includes('build') && platform === 'mp-weixin') {
	const modeIndex = args.indexOf('--mode')
	const mode = modeIndex >= 0 ? args[modeIndex + 1] : 'production'
	const apiBase = process.env.VITE_QICAI_API_BASE || loadEnv(mode, projectRoot, 'VITE_').VITE_QICAI_API_BASE
	let endpoint
	try { endpoint = new URL(apiBase) } catch {}
	if (!endpoint || endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || !endpoint.pathname.endsWith('/qicai/mobile')) {
		console.error('微信生产构建需要 VITE_QICAI_API_BASE=https://实际API域名/qicai/mobile；请在编译前配置绝对 HTTPS API 地址。')
		process.exit(1)
	}
}
const cli = path.join(projectRoot, 'node_modules', '@dcloudio', 'vite-plugin-uni', 'bin', 'uni.js')
const result = spawnSync(process.execPath, [cli, ...args], {
	cwd: projectRoot,
	env: { ...process.env, UNI_INPUT_DIR: projectRoot },
	stdio: 'inherit'
})

process.exit(result.status ?? 1)
