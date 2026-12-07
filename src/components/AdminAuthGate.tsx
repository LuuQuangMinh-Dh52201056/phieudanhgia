import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { LogOut, ShieldCheck } from 'lucide-react'
import { AdminDashboardLayout, type AdminView } from './AdminDashboardLayout'
import { PublicTrainingOverview } from './PublicTrainingOverview'
import { consumeAdminAccessLink, signOutAdmin, subscribeAdminSession } from '../services/adminAuthStore'
import type { AdminSession } from '../types/adminAuth'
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

  return <div className="admin-dashboard admin-dashboard--public">
    <AdminDashboardLayout
      view={view}
      onViewChange={setView}
      mode="public"
      status="Xem trực tiếp"
    >
      {openingLink && <p className="admin-notice is-success" role="status">Đang mở liên kết quản trị…</p>}
      {error && <p className="admin-notice is-error" role="alert">{error}</p>}
      <PublicTrainingOverview view={view} />
    </AdminDashboardLayout>
  </div>
}
