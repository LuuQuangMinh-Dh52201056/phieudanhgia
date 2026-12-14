import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, LoaderCircle, LockKeyhole, LogOut, ShieldCheck } from 'lucide-react'
import { TrainingCenterBrand } from './TrainingCenterBrand'
import { consumeAdminAccessLink, signOutAdmin, subscribeAdminSession } from '../services/adminAuthStore'
import { subscribeLegacyArchiveRead } from '../services/evaluationAdminStore'
import type { AdminSession } from '../types/adminAuth'
import '../styles/admin-auth.css'

const initialSession: AdminSession = {
  loading: true,
  configured: false,
  user: null,
  isAuthorized: false,
  error: '',
}

export function AdminAuthGate({ children, legacyViewer }: { children: ReactNode; legacyViewer?: ReactNode }) {
  const [session, setSession] = useState(initialSession)
  const [openingLink, setOpeningLink] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')
  const [legacyEnabled, setLegacyEnabled] = useState(false)
  const hasLegacyViewer = Boolean(legacyViewer)

  useEffect(() => {
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.append(robots)
    return () => robots.remove()
  }, [])

  useEffect(() => subscribeAdminSession(setSession), [])
  useEffect(() => {
    if (!hasLegacyViewer) {
      setLegacyEnabled(false)
      return
    }
    return subscribeLegacyArchiveRead(setLegacyEnabled)
  }, [hasLegacyViewer])
  useEffect(() => {
    let active = true
    let requestNumber = 0

    const followLink = () => {
      let attempt: Promise<void> | undefined
      try {
        attempt = consumeAdminAccessLink()
      } catch {
        setError('Trình duyệt không thể mở liên kết quản trị. Hãy mở liên kết bằng trình duyệt thường.')
        return
      }
      if (!attempt) return

      const request = ++requestNumber
      const isCurrent = () => active && request === requestNumber
      setOpeningLink(true)
      setError('')
      void attempt.catch((cause: unknown) => {
        if (isCurrent()) setError(cause instanceof Error ? cause.message : 'Không thể mở liên kết quản trị.')
      }).finally(() => {
        if (isCurrent()) setOpeningLink(false)
      })
    }

    followLink()
    window.addEventListener('hashchange', followLink)
    return () => {
      active = false
      window.removeEventListener('hashchange', followLink)
    }
  }, [])

  const signOut = async () => {
    if (signingOut || openingLink) return
    setSigningOut(true)
    setError('')
    try {
      await signOutAdmin()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể kết thúc phiên quản trị. Vui lòng thử lại.')
    } finally {
      setSigningOut(false)
    }
  }

  const checking = session.loading || openingLink
  if (!checking && session.isAuthorized && session.user) {
    return <>
      <section className="admin-auth-toolbar" aria-label="Phiên quản trị">
        <div><ShieldCheck size={18} /><span>Quản trị viên</span><strong>{session.user.email || 'Trình duyệt đã cấp quyền'}</strong></div>
        <button type="button" onClick={() => { void signOut() }} disabled={signingOut}><LogOut size={16} />{signingOut ? 'Đang kết thúc phiên…' : 'Kết thúc phiên'}</button>
        {error && <p role="alert">{error}</p>}
      </section>
      <Fragment key={session.user.uid}>{children}</Fragment>
    </>
  }

  if (legacyEnabled && legacyViewer && !checking && !error) return legacyViewer

  const accessError = error || session.error
  return <main className="admin-access-screen">
    <section className="admin-access-card" aria-labelledby="admin-access-title">
      <TrainingCenterBrand compact />
      <span className="admin-access-icon" aria-hidden="true">
        {checking ? <LoaderCircle className="admin-spin" size={24} /> : <LockKeyhole size={24} />}
      </span>
      <h1 id="admin-access-title">Hồ sơ đánh giá nội bộ</h1>
      {checking
        ? <p role="status">{openingLink ? 'Đang mở liên kết quản trị…' : 'Đang kiểm tra quyền truy cập…'}</p>
        : <p>Mở liên kết riêng được trung tâm cấp để xem và quản lý phiếu đã lưu.</p>}
      {accessError && <p className="admin-access-error" role="alert">{accessError}</p>}
      <a className="admin-access-back" href="/"><ArrowLeft size={16} aria-hidden="true" /> Về trang lập phiếu</a>
    </section>
  </main>
}
