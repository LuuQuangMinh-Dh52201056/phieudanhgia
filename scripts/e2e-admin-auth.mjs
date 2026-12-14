import path from 'node:path'

const signedOut = { loading: false, configured: true, user: null, isAuthorized: false, error: '' }
const adminPath = '/ho-so'
const legacyPaths = ['/admin', '/admin/giaovien/A@7979']

async function contextWithSession(browser, offlineContext, initialSession) {
  const context = await offlineContext(browser, { viewport: { width: 390, height: 844 } })
  await context.addInitScript((session) => { window.__E2E_AUTH_INITIAL__ = session }, initialSession)
  return context
}

async function assertProtected(page, assert) {
  assert(await page.getByRole('navigation', { name: 'Điều hướng quản trị', exact: true }).count() === 0, 'Điều hướng quản trị chỉ mở khi được cấp quyền')
  assert(await page.getByRole('region', { name: 'Danh mục giáo viên và xe', exact: true }).count() === 0, 'Danh mục quản trị chỉ mở sau khi xác thực')
  assert(await page.getByRole('button', { name: 'Xuất CSV', exact: true }).count() === 0, 'Thao tác dữ liệu chỉ mở sau khi xác thực')
  assert(await page.getByRole('button', { name: /^(Thêm|Sửa|Xóa) (giáo viên|xe|phiếu)/ }).count() === 0, 'Khách không có thao tác thay đổi hồ sơ')
  assert(await page.locator('input[type="password"], input[type="email"]').count() === 0, 'Liên kết riêng không yêu cầu nhập mật khẩu hoặc email')
  assert(await page.getByRole('button', { name: /Dùng thiết bị này|Dùng tài khoản quản trị|Đăng nhập/ }).count() === 0, 'Không hiển thị nút đăng nhập')
  await page.waitForFunction(() => window.__E2E_STORES__.snapshot().activeRecordSubscriptions === 0)
}

async function assertPrivateGate(page, assert) {
  await page.getByRole('heading', { name: 'Hồ sơ đánh giá nội bộ', exact: true }).waitFor()
  assert(await page.locator('meta[name=robots]').getAttribute('content') === 'noindex, nofollow', 'Hồ sơ nội bộ yêu cầu công cụ tìm kiếm bỏ qua')
  assert(await page.getByRole('navigation', { name: 'Điều hướng đào tạo', exact: true }).count() === 0, 'Đường dẫn hồ sơ tách khỏi danh mục công khai')
  assert(await page.getByRole('link', { name: 'Về trang lập phiếu', exact: true }).getAttribute('href') === '/', 'Khách có đường quay lại trang lập phiếu')
  await assertProtected(page, assert)
}

async function assertArchiveOpened(page, assert) {
  await page.getByRole('region', { name: 'Phiên quản trị', exact: true }).waitFor()
  const adminNav = page.getByRole('navigation', { name: 'Điều hướng quản trị', exact: true })
  const recordsTab = adminNav.getByRole('button', { name: 'Phiếu đánh giá', exact: true })
  assert(await recordsTab.getAttribute('aria-current') === 'page', 'Mở liên kết hợp lệ phải vào thẳng danh sách phiếu')
  await page.waitForFunction(() => window.__E2E_STORES__.snapshot().activeRecordSubscriptions === 1)
  return adminNav
}

async function runPublicCatalogScenarios({ browser, offlineContext, baseUrl, artifactDir, assert }) {
  const context = await contextWithSession(browser, offlineContext, signedOut)
  try {
    const page = await context.newPage()
    await page.goto(new URL('/tra-cuu', baseUrl).href)
    await page.getByRole('heading', { name: 'Tổng quan đào tạo', exact: true }).waitFor()
    await page.getByRole('navigation', { name: 'Điều hướng đào tạo', exact: true }).waitFor()
    const stats = page.getByRole('region', { name: 'Thống kê đào tạo', exact: true })
    await stats.getByRole('article').filter({ hasText: 'Giáo viên' }).getByText('2', { exact: true }).waitFor()
    await stats.getByRole('article').filter({ hasText: 'Xe đào tạo' }).getByText('3', { exact: true }).waitFor()
    assert(await page.getByRole('region', { name: 'Thống kê đánh giá', exact: true }).count() === 0, 'Số liệu phiếu và học viên dành cho phiên quản trị')
    assert(await page.getByRole('heading', { name: /Truy cập quản trị|Mở liên kết quản trị riêng|Chưa cấu hình quản trị/ }).count() === 0, 'Trang mở trực tiếp không hiển thị yêu cầu cấp quyền')
    assert(await page.getByRole('alert').count() === 0, 'Trang mở trực tiếp không hiển thị cảnh báo quản trị')
    await assertProtected(page, assert)

    await page.getByRole('button', { name: 'Phiếu đánh giá', exact: true }).click()
    await page.getByRole('heading', { name: 'Phiếu đánh giá', exact: true }).waitFor()
    const publicForms = page.getByRole('region', { name: 'Các loại phiếu đánh giá', exact: true })
    await publicForms.waitFor()
    assert(await publicForms.getByRole('link', { name: 'Tạo phiếu đánh giá', exact: true }).getAttribute('href') === '/', 'Chế độ xem trực tiếp cho phép bắt đầu tạo phiếu')
    const courseSample = publicForms.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Sa hình', exact: true }) })
    await courseSample.getByText('Xem nội dung mẫu', { exact: true }).click()
    await courseSample.getByText('Bản mẫu hạng B số sàn', { exact: true }).waitFor()
    await courseSample.getByText('Dừng xe và khởi hành ngang dốc (lên dốc)', { exact: true }).waitFor()
    await assertProtected(page, assert)
    await page.getByRole('button', { name: 'Giáo viên & xe', exact: true }).click()
    await page.getByRole('heading', { name: 'Giáo viên và xe đào tạo', exact: true }).waitFor()
    const publicTeachers = page.getByRole('region', { name: 'Danh sách giáo viên', exact: true })
    await publicTeachers.getByRole('searchbox', { name: 'Tìm theo tên giáo viên', exact: true }).fill('tran trong')
    await publicTeachers.getByText('Trần Trọng Thức', { exact: true }).waitFor()
    assert(await publicTeachers.getByRole('listitem').count() === 1, 'Tìm giáo viên theo tên không dấu')
    const publicVehicles = page.getByRole('region', { name: 'Danh sách xe đào tạo', exact: true })
    await publicVehicles.getByRole('searchbox', { name: 'Tìm theo biển số hoặc hạng xe', exact: true }).fill('51h12345')
    await publicVehicles.getByText('51H-123.45', { exact: true }).waitFor()
    assert(await publicVehicles.getByRole('listitem').count() === 1, 'Tìm xe theo biển số không dấu phân cách')
    await assertProtected(page, assert)
    await page.getByRole('button', { name: 'Tổng quan', exact: true }).click()
    await stats.waitFor()
    await page.setViewportSize({ width: 320, height: 844 })
    const width = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
    assert(width.content <= width.viewport + 1, 'Danh mục tra cứu vừa màn hình 320px')
    await page.screenshot({ path: path.join(artifactDir, 'public-catalog-mobile.png'), fullPage: true, animations: 'disabled' })
  } finally {
    await context.close()
  }
}

export async function runAdminAuthScenarios({ browser, offlineContext, baseUrl, artifactDir, assert }) {
  await runPublicCatalogScenarios({ browser, offlineContext, baseUrl, artifactDir, assert })
  const context = await contextWithSession(browser, offlineContext, signedOut)
  const url = new URL(adminPath, baseUrl).href
  try {
    const page = await context.newPage()
    for (const pathname of [adminPath, ...legacyPaths]) {
      await page.goto(new URL(pathname, baseUrl).href)
      await assertPrivateGate(page, assert)
      assert(await page.getByRole('alert').count() === 0, 'Mở địa chỉ nội bộ không có mã chưa phát sinh lỗi xác thực')
      assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 0, 'Địa chỉ không có mã không gọi xác thực')
    }
    await page.screenshot({ path: path.join(artifactDir, 'admin-private-gate-mobile.png'), fullPage: true, animations: 'disabled' })

    await page.goto(url + '#admin-access=e2e.invalid.token&view=overview')
    await page.getByRole('alert').filter({ hasText: 'không hợp lệ hoặc đã hết hạn' }).waitFor()
    assert(new URL(page.url()).hash === '#view=overview', 'Đọc liên kết phải xóa mã riêng và giữ tham số khác')
    await assertPrivateGate(page, assert)

    await page.evaluate(() => { location.hash = 'admin-access=e2e.unapproved.token' })
    await page.getByRole('alert').filter({ hasText: 'chưa được cấp quyền' }).waitFor()
    await assertPrivateGate(page, assert)

    await page.evaluate(() => {
      window.__E2E_AUTH__.holdLink()
      location.hash = 'admin-access=e2e.valid.token'
    })
    await page.getByRole('status').filter({ hasText: 'Đang mở liên kết quản trị' }).waitFor()
    assert(!new URL(page.url()).hash, 'Xóa mã trước khi quá trình xác thực hoàn tất')
    await assertPrivateGate(page, assert)
    await page.evaluate(() => window.__E2E_AUTH__.releaseLink())
    const adminNav = await assertArchiveOpened(page, assert)
    assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 3, 'Mỗi liên kết chỉ gọi một lần')
    assert(await page.getByRole('link', { name: 'Tạo phiếu', exact: true }).getAttribute('href') === '/', 'Nút tạo phiếu mở quy trình đang dùng')
    await adminNav.getByRole('button', { name: 'Giáo viên & xe', exact: true }).click()
    const adminDirectory = page.getByRole('region', { name: 'Danh mục giáo viên và xe', exact: true })
    await adminDirectory.getByRole('button', { name: 'Thêm giáo viên', exact: true }).waitFor()
    await adminDirectory.getByRole('button', { name: 'Thêm xe', exact: true }).waitFor()
    await page.waitForFunction(() => window.__E2E_STORES__.snapshot().activeRecordSubscriptions === 1)

    await page.reload()
    await assertArchiveOpened(page, assert)
    await page.evaluate(() => { location.hash = 'admin-access=e2e.invalid.token' })
    await page.waitForFunction(() => !location.hash)
    await page.getByRole('region', { name: 'Phiên quản trị', exact: true }).waitFor()
    assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 0, 'Phiên đang dùng được giữ khi mở lại đường dẫn')
    for (const pathname of legacyPaths) {
      await page.goto(new URL(pathname, baseUrl).href)
      await assertArchiveOpened(page, assert)
      assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 0, 'Đường dẫn cũ cũng dùng phiên được cấp quyền')
    }
    await page.goto(new URL('/tra-cuu', baseUrl).href)
    await page.getByRole('navigation', { name: 'Điều hướng đào tạo', exact: true }).waitFor()
    await assertProtected(page, assert)
    assert(await page.locator('meta[name=robots][content*="noindex"]').count() === 0, 'Ẩn hồ sơ nội bộ khỏi tìm kiếm không ảnh hưởng trang tra cứu')
    await page.goto(url)
    await assertArchiveOpened(page, assert)

    await page.getByRole('button', { name: 'Kết thúc phiên', exact: true }).click()
    await assertPrivateGate(page, assert)
    await page.reload()
    await assertPrivateGate(page, assert)
  } finally {
    await context.close()
  }

  const unconfigured = await contextWithSession(browser, offlineContext, { ...signedOut, configured: false })
  try {
    const page = await unconfigured.newPage()
    await page.goto(url)
    await assertPrivateGate(page, assert)
    assert(await page.getByRole('alert').count() === 0, 'Trang nội bộ chưa có mã không hiện lỗi cấu hình')
    await page.evaluate(() => { location.hash = 'admin-access=e2e.valid.token' })
    await page.getByRole('alert').filter({ hasText: 'chưa được cấu hình UID quản trị' }).waitFor()
    assert(!new URL(page.url()).hash, 'Mã vẫn được xóa ở trang chưa cấu hình')
    await assertPrivateGate(page, assert)
  } finally {
    await unconfigured.close()
  }

  const legacyViewer = await contextWithSession(browser, offlineContext, signedOut)
  try {
    await legacyViewer.addInitScript(() => { window.__E2E_LEGACY_ARCHIVE__ = true })
    const page = await legacyViewer.newPage()
    await page.goto(new URL('/admin/giaovien/A@7979', baseUrl).href)
    await page.getByRole('heading', { name: 'Phiếu đánh giá', exact: true }).waitFor()
    await page.evaluate(() => window.__E2E_STORES__.replaceRecords([{
      id: 'legacy-report', studentName: 'Học viên phiếu cũ', teacherName: 'Giáo viên mẫu',
      trainingType: 'EXAM', vehicleCategory: 'B_MANUAL', evaluationDate: '2026-11-01',
      teacherComment: 'Nhận xét trên phiếu đã lưu', createdAt: '', updatedAt: '',
    }]))
    await page.getByRole('button', { name: 'Học viên phiếu cũ', exact: true }).click()
    const detail = page.getByRole('dialog', { name: 'Chi tiết phiếu của học viên Học viên phiếu cũ', exact: true })
    await detail.getByText('Nhận xét trên phiếu đã lưu', { exact: true }).waitFor()
    assert(await detail.getByRole('button', { name: /^(Sửa|Xóa) phiếu/ }).count() === 0, 'Chế độ xem trực tiếp không hiển thị thao tác sửa, xóa')
    assert(await page.getByRole('button', { name: /^(Xuất CSV|Giáo viên & xe)$/ }).count() === 0, 'Chế độ xem trực tiếp không mở xuất CSV hoặc danh mục quản trị')
    assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 0, 'Đường dẫn cũ mở phiếu khi được cấp quyền đọc công khai mà không cần xác thực')
    await page.goto(url)
    await assertPrivateGate(page, assert)
  } finally {
    await legacyViewer.close()
  }
}
