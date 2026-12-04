import { browserLocalPersistence, onAuthStateChanged, setPersistence, signInWithCustomToken, signOut } from 'firebase/auth'
import { firebaseAuth } from '../lib/firebase'
import type { AdminSession } from '../types/adminAuth'
import { takeAdminAccessToken } from '../utils/adminAccessLink'
import { BackendOperationError, getBackendErrorCode } from './firestoreOperations'

const configuredUids = String(import.meta.env.VITE_FIREBASE_ADMIN_UIDS ?? '').split(/[\s,]+/).filter(Boolean)
const authorizedUids = new Set(configuredUids.some((uid) => uid === 'REPLACE_WITH_ADMIN_UID' || uid === 'UID_ADMIN_THAT')
  ? [] : configuredUids.filter((uid) => uid.length <= 128))
let pendingLink: Promise<void> | undefined

const invalidLink = 'Liên kết quản trị không hợp lệ hoặc đã hết hạn. Hãy mở một liên kết mới.'
const storageError = 'Trình duyệt chưa lưu được phiên quản trị. Hãy mở liên kết bằng trình duyệt thường có cho phép lưu dữ liệu trang web.'
const authErrors: Record<string, string> = {
  'auth/invalid-custom-token': invalidLink,
  'auth/custom-token-mismatch': 'Liên kết quản trị thuộc dự án Firebase khác.',
  'auth/invalid-credential': invalidLink,
  'auth/user-token-expired': invalidLink,
  'auth/user-disabled': 'Tài khoản này đã bị vô hiệu hóa.',
  'auth/too-many-requests': 'Có quá nhiều yêu cầu xác thực. Vui lòng chờ ít phút rồi thử lại.',
  'auth/network-request-failed': 'Không thể kết nối Firebase. Kiểm tra Internet rồi mở lại liên kết quản trị.',
  'auth/invalid-api-key': 'Cấu hình Firebase không hợp lệ.',
  'auth/app-not-authorized': 'Ứng dụng chưa được Firebase cho phép xác thực.',
  'auth/web-storage-unsupported': storageError,
  'auth/unsupported-persistence-type': storageError,
  'auth/operation-not-supported-in-this-environment': storageError,
}

function translateAuthError(error: unknown): Error {
  const code = getBackendErrorCode(error)
  return error instanceof BackendOperationError
    ? error
    : new BackendOperationError(authErrors[code] ?? 'Không thể xác thực phiên quản trị. Vui lòng thử lại.', code, error)
}

export function subscribeAdminSession(onState: (state: AdminSession) => void): () => void {
  if (authorizedUids.size === 0) {
    onState({ loading: false, configured: false, user: null, isAuthorized: false, error: '' })
    return () => undefined
  }

  const reportError = (error: unknown) => onState({
    loading: false, configured: true, user: null, isAuthorized: false, error: translateAuthError(error).message,
  })
  try {
    return onAuthStateChanged(firebaseAuth, (user) => {
      const isAuthorized = user !== null && authorizedUids.has(user.uid)
      onState({
        loading: false,
        configured: true,
        user: user ? { uid: user.uid, email: user.email } : null,
        isAuthorized,
        error: '',
      })
    }, reportError)
  } catch (error) {
    reportError(error)
    return () => undefined
  }
}

async function openAdminLink(token: string): Promise<void> {
  if (authorizedUids.size === 0) {
    throw new BackendOperationError('Ứng dụng chưa được cấu hình UID quản trị.', 'admin/not-configured')
  }
  await firebaseAuth.authStateReady()
  if (firebaseAuth.currentUser && authorizedUids.has(firebaseAuth.currentUser.uid)) return

  if (token.length > 8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) {
    throw new BackendOperationError(invalidLink, 'admin/invalid-link')
  }
  try {
    await setPersistence(firebaseAuth, browserLocalPersistence)
    const credential = await signInWithCustomToken(firebaseAuth, token)
    if (!authorizedUids.has(credential.user.uid)) {
      await signOut(firebaseAuth)
      throw new BackendOperationError('Liên kết này chưa được cấp quyền quản trị.', 'admin/permission-denied')
    }
  } catch (error) {
    throw translateAuthError(error)
  }
}

export function consumeAdminAccessLink(): Promise<void> | undefined {
  const token = takeAdminAccessToken()
  if (token === null) return pendingLink

  const previous = pendingLink?.catch(() => undefined) ?? Promise.resolve()
  const attempt = previous.then(() => openAdminLink(token))
  pendingLink = attempt
  const clear = () => {
    if (pendingLink === attempt) pendingLink = undefined
  }
  void attempt.then(clear, clear)
  return attempt
}

export async function signOutAdmin(): Promise<void> {
  try {
    await signOut(firebaseAuth)
  } catch (error) {
    throw translateAuthError(error)
  }
}
