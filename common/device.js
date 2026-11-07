import { requireNativePrivacy } from './privacy.js'
export async function chooseProofImages(existing, onSuccess) {
	try { await requireNativePrivacy() } catch (error) { uni.showToast({ title: error.message, icon: 'none' }); return }
	uni.chooseImage({ count: Math.max(1, 3 - existing.length), sourceType: ['camera', 'album'], success: result => onSuccess([...existing, ...result.tempFilePaths].slice(0, 3)), fail: error => {
		if (/cancel/i.test(error.errMsg || '')) return
		uni.showToast({ title: /auth|permission|deny/i.test(error.errMsg || '') ? '无法访问相机或相册，请检查微信权限设置' : '选择照片失败，请重试', icon: 'none' })
	} })
}

export function callContact(phoneNumber) {
	if (!phoneNumber) return
	uni.makePhoneCall({ phoneNumber, fail: error => { if (!/cancel/i.test(error.errMsg || '')) uni.showToast({ title: '未能打开拨号，请稍后重试', icon: 'none' }) } })
}
