import { takeAdminAccessToken } from '../../src/utils/adminAccessLink.ts'

const copy = (value) => structuredClone(value)
const listeners = new Set()
const sessionKey = '__E2E_ADMIN_LINK_SESSION__'
const authorizedUser = { uid: 'e2e-authorized-admin', email: 'admin@example.invalid' }
const savedSession = localStorage.getItem(sessionKey) === authorizedUser.uid
let session = {
  loading: false,
  configured: true,
  user: authorizedUser,
  isAuthorized: true,
  error: '',
  ...(globalThis.__E2E_AUTH_INITIAL__ ?? {}),
  ...(savedSession ? { user: authorizedUser, isAuthorized: true } : {}),
}
let heldLink = null
let pendingLink
let linkCalls = 0

function emit(updates) {
  session = { ...session, ...copy(updates) }
  for (const listener of listeners) listener(copy(session))
}

export function subscribeAdminSession(onState) {
  listeners.add(onState)
  queueMicrotask(() => {
    if (listeners.has(onState)) onState(copy(session))
  })
  return () => listeners.delete(onState)
}

export function consumeAdminAccessLink() {
  const token = takeAdminAccessToken()
  if (token === null) return pendingLink
  const attempt = (async () => {
    if (!session.configured) throw new Error('Ứng dụng chưa được cấu hình UID quản trị.')
    if (session.isAuthorized) return
    linkCalls += 1
    if (heldLink) await heldLink.promise
    if (token === 'e2e.unapproved.token') throw new Error('Liên kết này chưa được cấp quyền quản trị.')
    if (token !== 'e2e.valid.token') throw new Error('Liên kết quản trị không hợp lệ hoặc đã hết hạn.')
    localStorage.setItem(sessionKey, authorizedUser.uid)
    emit({ loading: false, user: authorizedUser, isAuthorized: true, error: '' })
  })()
  pendingLink = attempt
  const clear = () => { if (pendingLink === attempt) pendingLink = undefined }
  void attempt.then(clear, clear)
  return attempt
}

export async function signOutAdmin() {
  localStorage.removeItem(sessionKey)
  emit({ loading: false, user: null, isAuthorized: false, error: '' })
}

globalThis.__E2E_AUTH__ = {
  snapshot: () => ({ ...copy(session), linkCalls }),
  setSession: emit,
  holdLink() {
    let release
    const promise = new Promise((resolve) => { release = resolve })
    heldLink = { promise, release }
  },
  releaseLink() { heldLink?.release(); heldLink = null },
}
