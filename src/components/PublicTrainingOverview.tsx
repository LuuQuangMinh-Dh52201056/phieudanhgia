import { useState, type ReactNode } from 'react'
import { ArrowRight, BookOpenCheck, CarFront, ChevronDown, ClipboardList, Map, Route, Search, Users } from 'lucide-react'
import { createChecklistItems } from '../data/checklistConfigs'
import { createEmergencyEvaluation, getLessonConfigs, VEHICLE_LABELS } from '../data/lessonConfigs'
import { useTrainingDirectory } from '../hooks/useTrainingDirectory'
import { normalizeDirectoryName, normalizeVehiclePlate } from '../services/trainingDirectoryStore'
import type { TrainingType } from '../types/evaluation'
import { AdminDashboardLayout, type AdminView } from './AdminDashboardLayout'
import '../styles/public-training-overview.css'

const evaluationTypes = [
  { id: 'BASIC', name: 'Tập cơ bản', description: 'Làm quen với xe và luyện các thao tác điều khiển ban đầu.', Icon: BookOpenCheck },
  { id: 'COURSE', name: 'Sa hình', description: 'Thực hành các bài sa hình và xử lý tình huống khẩn cấp.', Icon: Map },
  { id: 'ROAD', name: 'Đường trường', description: 'Vận hành xe, quan sát và xử lý tình huống trên đường.', Icon: Route },
] satisfies { id: TrainingType; name: string; description: string; Icon: typeof BookOpenCheck }[]

export function PublicTrainingPage() {
  const [view, setView] = useState<AdminView>('overview')
  return <div className="admin-dashboard admin-dashboard--public">
    <AdminDashboardLayout view={view} onViewChange={setView} mode="public" status="Xem trực tiếp">
      {view === 'records' ? <PublicEvaluationTypes /> : <PublicDirectory view={view} />}
    </AdminDashboardLayout>
  </div>
}

function PublicDirectory({ view }: { view: Exclude<AdminView, 'records'> }) {
  const directory = useTrainingDirectory()
  const [teacherSearch, setTeacherSearch] = useState('')
  const [vehicleSearch, setVehicleSearch] = useState('')

  if (view === 'overview') {
    const stats = [
      { label: 'Giáo viên', count: directory.teachers.length, loading: directory.teachersLoading, error: directory.teacherError, Icon: Users },
      { label: 'Xe đào tạo', count: directory.vehicles.length, loading: directory.vehiclesLoading, error: directory.vehicleError, Icon: CarFront },
      { label: 'Loại phiếu đánh giá', count: evaluationTypes.length, loading: false, error: '', Icon: ClipboardList },
    ]

    return <>
      <section className="admin-stats public-training-stats" aria-label="Thống kê đào tạo">
        {stats.map(({ label, count, loading, error, Icon }) => <article key={label} aria-busy={loading}>
          <div className="admin-stat-top">
            <i><Icon size={20} aria-hidden="true" /></i>
            <span>{label}</span>
          </div>
          {loading || error ? <p>{loading ? 'Đang tải…' : 'Chưa tải được'}</p> : <strong>{count.toLocaleString('vi-VN')}</strong>}
        </article>)}
      </section>
      {directory.error && <DirectoryError onRetry={directory.refresh} />}
      <section className="admin-card public-training-create" aria-labelledby="public-training-create-title">
        <span className="public-training-icon"><ClipboardList size={24} aria-hidden="true" /></span>
        <div>
          <h2 id="public-training-create-title">Đánh giá buổi thực hành</h2>
          <p>Chọn hạng xe và nội dung thực hành để lập phiếu cho học viên.</p>
        </div>
        <CreateEvaluationLink />
      </section>
    </>
  }

  const teacherQuery = normalizeDirectoryName(teacherSearch)
  const plateQuery = normalizeVehiclePlate(vehicleSearch)
  const vehicleQuery = normalizeDirectoryName(vehicleSearch)
  const visibleTeachers = directory.teachers.filter(({ name }) => normalizeDirectoryName(name).includes(teacherQuery))
  const visibleVehicles = directory.vehicles.filter(({ plateNumber, vehicleCategory }) =>
    (plateQuery !== '' && normalizeVehiclePlate(plateNumber).includes(plateQuery)) ||
    normalizeDirectoryName(VEHICLE_LABELS[vehicleCategory]).includes(vehicleQuery),
  )

  return <div className="public-training-columns">
    <DirectoryCard
      label="Danh sách giáo viên"
      title="Giáo viên"
      Icon={Users}
      total={directory.teachers.length}
      loading={directory.teachersLoading}
      hasError={Boolean(directory.teacherError)}
      onRetry={directory.refresh}
      searchLabel="Tìm theo tên giáo viên"
      searchValue={teacherSearch}
      onSearchChange={setTeacherSearch}
      items={visibleTeachers.map(({ id, name }) => <li key={id}>{name}</li>)}
    />
    <DirectoryCard
      label="Danh sách xe đào tạo"
      title="Xe đào tạo"
      Icon={CarFront}
      total={directory.vehicles.length}
      loading={directory.vehiclesLoading}
      hasError={Boolean(directory.vehicleError)}
      onRetry={directory.refresh}
      searchLabel="Tìm theo biển số hoặc hạng xe"
      searchValue={vehicleSearch}
      onSearchChange={setVehicleSearch}
      items={visibleVehicles.map(({ id, plateNumber, vehicleCategory }) => <li key={id} className="public-training-vehicle">
        <strong>{plateNumber}</strong>
        <span>{VEHICLE_LABELS[vehicleCategory]}</span>
      </li>)}
    />
  </div>
}

interface DirectoryCardProps {
  label: string
  title: string
  Icon: typeof Users
  total: number
  loading: boolean
  hasError: boolean
  onRetry: () => void
  searchLabel: string
  searchValue: string
  onSearchChange: (value: string) => void
  items: ReactNode[]
}

function DirectoryCard({ label, title, Icon, total, loading, hasError, onRetry, searchLabel, searchValue, onSearchChange, items }: DirectoryCardProps) {
  return <section className="admin-card public-training-directory" aria-label={label} aria-busy={loading}>
    <div className="admin-card-heading">
      <h2><span className="public-training-icon"><Icon size={20} aria-hidden="true" /></span>{title}</h2>
      {!loading && !hasError && <span className="public-training-total">{total.toLocaleString('vi-VN')} mục</span>}
    </div>
    {loading && <p className="public-training-message" role="status">Đang tải danh sách…</p>}
    {hasError && <DirectoryError onRetry={onRetry} />}
    {!loading && !hasError && (total === 0
      ? <p className="public-training-message">Danh mục đang trống.</p>
      : <>
        <label className="public-training-search">
          <span>{searchLabel}</span>
          <span className="public-training-search-field">
            <Search size={17} aria-hidden="true" />
            <input type="search" value={searchValue} onChange={(event) => onSearchChange(event.target.value)} />
          </span>
        </label>
        {items.length > 0
          ? <ul className="public-training-list" role="list">{items}</ul>
          : <p className="public-training-message" role="status">Không tìm thấy kết quả phù hợp.</p>}
      </>)}
  </section>
}

function PublicEvaluationTypes() {
  return <section className="public-training-forms" aria-labelledby="public-training-forms-title">
    <div className="public-training-section-heading">
      <h2 id="public-training-forms-title">Các loại phiếu đánh giá</h2>
      <CreateEvaluationLink />
    </div>
    <ul className="public-training-form-list" role="list">
      {evaluationTypes.map(({ id, name, description, Icon }) => <li key={id} className="admin-card">
        <span className="public-training-icon"><Icon size={22} aria-hidden="true" /></span>
        <h3>{name}</h3>
        <p>{description}</p>
        <EvaluationSample type={id} />
      </li>)}
    </ul>
  </section>
}

function EvaluationSample({ type }: { type: TrainingType }) {
  const category = 'B_MANUAL'
  const items = type === 'COURSE'
    ? [...getLessonConfigs(category), createEmergencyEvaluation()].map(({ id, name, focus }) => ({
      id,
      title: name,
      description: focus.join(' · '),
    }))
    : createChecklistItems(type, category)

  return <details className="public-training-sample">
    <summary>Xem nội dung mẫu <ChevronDown size={17} aria-hidden="true" /></summary>
    <p>Bản mẫu hạng B số sàn</p>
    <ol>{items.map(({ id, title, description }) => <li key={id}>
      <strong>{title}</strong>
      {description && <span>{description}</span>}
    </li>)}</ol>
  </details>
}

function CreateEvaluationLink() {
  return <a className="admin-button is-primary" href="/">Tạo phiếu đánh giá <ArrowRight size={17} aria-hidden="true" /></a>
}

function DirectoryError({ onRetry }: { onRetry: () => void }) {
  return <div className="public-training-error">
    <p role="alert">Chưa tải được danh mục đào tạo.</p>
    <button type="button" className="admin-button" onClick={onRetry}>Tải lại danh mục</button>
  </div>
}
