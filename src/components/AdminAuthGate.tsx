import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Link2, LockKeyhole, LogOut, ShieldCheck } from 'lucide-react'
import { AdminDashboardLayout, AdminDashboardStats, type AdminView } from './AdminDashboardLayout'
import { consumeAdminAccessLink, signOutAdmin, subscribeAdminSession } from '../services/adminAuthStore'
import type { AdminSession } from '../types/adminAuth'
import { formatDate, getTodayInputValue } from '../utils/evaluation'
import '../styles/admin-auth.css'

const initialSession: AdminSession = {
  loading: true,
  configured: false,
  user: null,
  isAuthorized: false,
  error: '',
}

export function AdminAuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(initialSession)
  const [view, setView] = useState<AdminView>('overview')
  const [openingLink, setOpeningLink] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => subscribeAdminSession(setSession), [])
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

  const displayError = error || session.error
  return <div className="admin-dashboard">
    <AdminDashboardLayout
      view={view}
      onViewChange={setView}
      status={checking ? 'Đang xác thực' : 'Cần liên kết riêng'}
      statusAttention={!checking}
    >
      {view === 'overview' && <AdminDashboardStats todayLabel={formatDate(getTodayInputValue())} />}
      {checking ? <section className="admin-card admin-auth-card" role="status">
        <p>{openingLink ? 'Đang mở liên kết quản trị…' : 'Đang kiểm tra phiên quản trị…'}</p>
      </section> : <section className="admin-card admin-auth-card" aria-label="Quyền truy cập quản trị">
        <header className="admin-auth-card-heading">
          <span aria-hidden="true"><LockKeyhole size={20} /></span>
          <h2>{session.configured ? 'Mở liên kết quản trị riêng' : 'Chưa cấu hình quản trị'}</h2>
        </header>
        <p>{session.configured
          ? 'Mở liên kết do trung tâm cấp trên trình duyệt này để sử dụng phiếu đánh giá, giáo viên và xe.'
          : 'Liên hệ người phụ trách để cấu hình quyền truy cập trên Firebase.'}</p>
        {displayError && <p className="admin-auth-error" role="alert">{displayError}</p>}
        {session.user && <button className="admin-button" type="button" disabled={signingOut} onClick={() => { void signOut() }}>
          <LogOut size={16} /> Kết thúc phiên hiện tại
        </button>}
        {session.configured && <small className="admin-auth-link-note"><Link2 size={14} /> Các lần sau, mở trang quản trị trực tiếp trên trình duyệt đã cấp quyền.</small>}
      </section>}
    </AdminDashboardLayout>
  </div>
}
