import type { ReactNode } from 'react'
import { ArrowRight, CalendarDays, CarFront, Check, ChevronRight, ClipboardList, FileText, LayoutDashboard, Users } from 'lucide-react'
import { TrainingCenterBrand } from './TrainingCenterBrand'
import '../styles/admin-teachers.css'

const views = {
  overview: {
    label: 'Tổng quan',
    title: 'Tổng quan đào tạo',
    description: 'Theo dõi phiếu đánh giá, giáo viên và học viên của trung tâm.',
    Icon: LayoutDashboard,
  },
  records: {
    label: 'Phiếu đánh giá',
    title: 'Phiếu đánh giá',
    description: 'Tìm kiếm, xem lại và quản lý phiếu đánh giá của trung tâm.',
    Icon: ClipboardList,
  },
  directory: {
    label: 'Giáo viên & xe',
    title: 'Giáo viên và xe đào tạo',
    description: 'Quản lý giáo viên cùng phương tiện đào tạo theo từng hạng xe.',
    Icon: Users,
  },
}

export type AdminView = keyof typeof views

const publicDescriptions: Record<AdminView, string> = {
  overview: 'Tra cứu danh mục đào tạo và bắt đầu lập phiếu đánh giá thực hành lái xe.',
  records: 'Xem các loại phiếu đánh giá thực hành đang được sử dụng tại trung tâm.',
  directory: 'Tra cứu giáo viên, biển số và hạng xe đào tạo.',
}

interface AdminDashboardLayoutProps {
  view: AdminView
  onViewChange: (view: AdminView) => void
  mode?: 'public' | 'admin'
  readOnly?: boolean
  status: string
  statusAttention?: boolean
  headingActions?: ReactNode
  children: ReactNode
}

export function AdminDashboardLayout({ view, onViewChange, mode = 'admin', readOnly = false, status, statusAttention, headingActions, children }: AdminDashboardLayoutProps) {
  const { label, title, description } = views[view]
  const publicView = mode === 'public'
  const navigation = (Object.keys(views) as AdminView[]).filter((id) => !readOnly || id !== 'directory')
  const caption = publicView ? 'ĐÀO TẠO LÁI XE' : readOnly ? 'TRA CỨU PHIẾU ĐÁNH GIÁ' : 'KHÔNG GIAN QUẢN TRỊ'
  const navigationLabel = publicView ? 'Điều hướng đào tạo' : readOnly ? 'Điều hướng phiếu đánh giá' : 'Điều hướng quản trị'
  const pageDescription = publicView ? publicDescriptions[view]
    : readOnly && view === 'records' ? 'Tìm kiếm và xem lại các phiếu đánh giá đã lưu.' : description
  return <>
    <aside className="admin-sidebar">
      <a href="/" className="admin-sidebar-brand" aria-label="Phú Giáo — về trang tạo phiếu"><TrainingCenterBrand compact /></a>
      <span className="admin-sidebar-caption">{caption}</span>
      <nav aria-label={navigationLabel}>
        {navigation.map((id) => {
          const { Icon, label } = views[id]
          return <button key={id} type="button" aria-current={view === id ? 'page' : undefined} onClick={() => onViewChange(id)}>
            <Icon size={20} /><span>{label}</span>{view === id && <ChevronRight size={15} />}
          </button>
        })}
      </nav>
      <div className="admin-sidebar-footer"><span className="admin-sidebar-seal"><Check size={21} /></span><strong>Đồng hành cùng<br />từng tay lái.</strong><p>Trung tâm Giáo dục nghề nghiệp Phú Giáo</p><a href="/">Tạo phiếu mới <ArrowRight size={15} /></a></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar">
        <div><span>Phú Giáo</span><ChevronRight size={14} /><strong>{label}</strong></div>
        <span className={`admin-live ${statusAttention ? 'has-error' : ''}`}><i />{status}</span>
      </header>
      <div className="admin-workspace">
        <section className="admin-page-heading">
          <div><h1>{title}</h1><p>{pageDescription}</p></div>
          {headingActions}
        </section>
        {children}
        <footer className="admin-workspace-footer"><span>PHÚ GIÁO</span><p>Trung tâm Giáo dục nghề nghiệp</p><span>{publicView || readOnly ? 'Thông tin đào tạo' : 'Quản lý đào tạo'}</span></footer>
      </div>
    </main>
  </>
}

interface AdminDashboardStatsProps {
  records?: number
  teachers?: number
  students?: number
  today?: number
  todayLabel: string
}

export function AdminDashboardStats({ records, teachers, students, today, todayLabel }: AdminDashboardStatsProps) {
  const stats = [
    { label: 'Tổng phiếu đánh giá', value: records, Icon: FileText, note: 'Đã lưu tại trung tâm' },
    { label: 'Giáo viên', value: teachers, Icon: Users, note: 'Đã thực hiện đánh giá' },
    { label: 'Học viên', value: students, Icon: CarFront, note: 'Theo tên trong phiếu' },
    { label: 'Phiếu hôm nay', value: today, Icon: CalendarDays, note: todayLabel },
  ]
  return <section className="admin-stats" aria-label="Thống kê đánh giá">
    {stats.map(({ label, value, Icon, note }) => <article key={label}>
      <div className="admin-stat-top"><span>{label}</span><i><Icon size={19} /></i></div>
      <strong>{value?.toLocaleString('vi-VN') ?? '—'}</strong><small>{note}</small>
    </article>)}
  </section>
}
