import path from 'node:path'

const signedOut = { loading: false, configured: true, user: null, isAuthorized: false, error: '' }
const adminPath = '/admin/giaovien/A@7979'

async function contextWithSession(browser, offlineContext, initialSession) {
  const context = await offlineContext(browser, { viewport: { width: 390, height: 844 } })
  await context.addInitScript((session) => { window.__E2E_AUTH_INITIAL__ = session }, initialSession)
  return context
}

async function assertProtected(page, assert) {
  assert(await page.getByRole('navigation', { name: 'Điều hướng quản trị' }).isVisible(), 'Phải mở thẳng giao diện quản trị')
  assert(await page.getByRole('region', { name: 'Danh mục giáo viên và xe', exact: true }).count() === 0, 'Danh mục quản trị chỉ mở sau khi xác thực')
  assert(await page.getByRole('button', { name: 'Xuất CSV', exact: true }).count() === 0, 'Thao tác dữ liệu chỉ mở sau khi xác thực')
  assert(await page.locator('input[type="password"], input[type="email"]').count() === 0, 'Giao diện quản trị không có ô nhập mật khẩu hoặc email')
  await page.waitForFunction(() => window.__E2E_STORES__.snapshot().activeRecordSubscriptions === 0)
}

export async function runAdminAuthScenarios({ browser, offlineContext, baseUrl, artifactDir, assert }) {
  const context = await contextWithSession(browser, offlineContext, signedOut)
  const url = new URL(adminPath, baseUrl).href
  try {
    const page = await context.newPage()
    await page.goto(url)
    await page.getByRole('heading', { name: 'Tổng quan đào tạo', exact: true }).waitFor()
    await page.getByRole('heading', { name: 'Mở liên kết quản trị riêng', exact: true }).waitFor()
    const stats = page.getByRole('region', { name: 'Thống kê đánh giá' })
    const values = await stats.locator('article > strong').allTextContents()
    assert(values.length === 4 && values.every((value) => value === '—'), 'Chưa có quyền thì không hiện số liệu')

    await page.getByRole('button', { name: 'Phiếu đánh giá', exact: true }).click()
    await page.getByRole('heading', { name: 'Phiếu đánh giá', exact: true }).waitFor()
    await assertProtected(page, assert)
    await page.getByRole('button', { name: 'Giáo viên & xe', exact: true }).click()
    await page.getByRole('heading', { name: 'Giáo viên và xe đào tạo', exact: true }).waitFor()
    await assertProtected(page, assert)
    await page.getByRole('button', { name: 'Tổng quan', exact: true }).click()
    await page.setViewportSize({ width: 320, height: 844 })
    const width = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
    assert(width.content <= width.viewport + 1, 'Giao diện quản trị vừa màn hình 320px')
    await page.screenshot({ path: path.join(artifactDir, 'admin-overview-guest-mobile.png'), fullPage: true })

    await page.goto(url + '#admin-access=e2e.invalid.token&view=overview')
    await page.getByRole('alert').filter({ hasText: 'không hợp lệ hoặc đã hết hạn' }).waitFor()
    assert(new URL(page.url()).hash === '#view=overview', 'Đọc liên kết phải xóa mã riêng và giữ tham số khác')
    await assertProtected(page, assert)

    await page.evaluate(() => { location.hash = 'admin-access=e2e.unapproved.token' })
    await page.getByRole('alert').filter({ hasText: 'chưa được cấp quyền' }).waitFor()
    await assertProtected(page, assert)

    await page.evaluate(() => {
      window.__E2E_AUTH__.holdLink()
      location.hash = 'admin-access=e2e.valid.token'
    })
    await page.getByRole('status').filter({ hasText: 'Đang mở liên kết quản trị' }).waitFor()
    assert(!new URL(page.url()).hash, 'Xóa mã trước khi quá trình xác thực hoàn tất')
    await assertProtected(page, assert)
    await page.evaluate(() => window.__E2E_AUTH__.releaseLink())
    await page.getByRole('region', { name: 'Phiên quản trị', exact: true }).waitFor()
    assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 3, 'Mỗi liên kết chỉ gọi một lần')
    assert(await page.getByRole('link', { name: 'Tạo phiếu', exact: true }).getAttribute('href') === '/', 'Nút tạo phiếu mở quy trình đang dùng')

    await page.reload()
    await page.getByRole('region', { name: 'Phiên quản trị', exact: true }).waitFor()
    await page.evaluate(() => { location.hash = 'admin-access=e2e.invalid.token' })
    await page.waitForFunction(() => !location.hash)
    await page.getByRole('region', { name: 'Phiên quản trị', exact: true }).waitFor()
    assert(await page.evaluate(() => window.__E2E_AUTH__.snapshot().linkCalls) === 0, 'Phiên đang dùng được giữ khi mở lại đường dẫn')

    await page.getByRole('button', { name: 'Kết thúc phiên', exact: true }).click()
    await page.getByRole('heading', { name: 'Mở liên kết quản trị riêng', exact: true }).waitFor()
    await page.reload()
    await page.getByRole('heading', { name: 'Mở liên kết quản trị riêng', exact: true }).waitFor()
    await assertProtected(page, assert)
  } finally {
    await context.close()
  }

  const unconfigured = await contextWithSession(browser, offlineContext, { ...signedOut, configured: false })
  try {
    const page = await unconfigured.newPage()
    await page.goto(url + '#admin-access=e2e.valid.token')
    await page.getByRole('heading', { name: 'Chưa cấu hình quản trị', exact: true }).waitFor()
    assert(!new URL(page.url()).hash, 'Mã vẫn được xóa ở trang chưa cấu hình')
    await assertProtected(page, assert)
  } finally {
    await unconfigured.close()
  }
}
