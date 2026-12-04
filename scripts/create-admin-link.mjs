import { readFile } from 'node:fs/promises'
import { applicationDefault, deleteApp, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const projectId = 'webdanhgia-3417e'
const adminPage = 'https://phieudanhgia.onrender.com/admin/giaovien/A@7979'
const [requestedUid, ...rest] = process.argv.slice(2)

if (requestedUid === '--help') {
  console.log('npm run admin:link -- [UID trong firestore.rules]')
  console.log('Chạy trên máy quản lý Firebase đã cấu hình Application Default Credentials.')
} else {
  await issueLink().catch((error) => {
    console.error('Chưa thể cấp liên kết quản trị.', error.message)
    process.exitCode = 1
  })
}

async function issueLink() {
  if (rest.length) throw new Error('Chỉ nhận một UID quản trị.')
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Hãy tắt cấu hình Auth Emulator trước khi cấp liên kết thật.')
  const rules = await readFile(new URL('../firebase/firestore.rules', import.meta.url), 'utf8')
  const declaration = rules.match(/^\s*let adminUids\s*=\s*\[([^\]\r\n]*)\]\s*;/m)
  const uids = declaration?.[1].split(',').map((entry) => entry.trim().match(/^'([A-Za-z0-9_-]{1,128})'$/)?.[1])
  if (!uids?.length || uids.some((uid) => !uid || uid === 'REPLACE_WITH_ADMIN_UID' || uid === 'UID_ADMIN_THAT')) {
    throw new Error('Hãy thiết lập danh sách adminUids trong firebase/firestore.rules.')
  }
  const uid = requestedUid ?? (uids.length === 1 ? uids[0] : undefined)
  if (!uid || !uids.includes(uid)) throw new Error('Hãy chọn một UID đã có trong firestore.rules.')

  const app = initializeApp({
    projectId,
    credential: applicationDefault(),
    serviceAccountId: process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_ID || undefined,
  })
  try {
    const auth = getAuth(app)
    if ((await auth.getUser(uid)).disabled) throw new Error('Tài khoản này đã bị vô hiệu hóa.')
    const token = await auth.createCustomToken(uid)
    const link = new URL(adminPage)
    link.hash = new URLSearchParams({ 'admin-access': token }).toString()
    console.log(link.href)
  } finally {
    await deleteApp(app)
  }
}
