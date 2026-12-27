import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'

const port = Number(process.env.BOOKORY_SMOKE_PORT || 5177)
const url = 'http://127.0.0.1:' + port
const vite = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort',
  ],
  { stdio: 'inherit' },
)
let browser
const evidence = process.env.BOOKORY_EVIDENCE_DIR
const checks = []
const ok = (message) => {
  checks.push(message)
  console.log('PASS:', message)
}
try {
  for (let i = 0; i < 60; i++) {
    if (vite.exitCode !== null) throw Error('Vite exited')
    try {
      if ((await fetch(url)).ok) break
    } catch {}
    await new Promise((r) => setTimeout(r, 500))
    if (i === 59) throw Error('Vite not ready')
  }
  browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  })
  const page = await context.newPage()
  const errors = []
  const unsupported = []
  page.on('pageerror', (e) => errors.push(e.message))
  const category = [
    { id: 1, name: 'Văn học', slug: 'van-hoc' },
    { id: 2, name: 'Kinh tế', slug: 'kinh-te' },
  ]
  const books = [
    {
      id: 1,
      title: 'Sách mẫu A',
      price: 108000,
      coverImageUrl: '/figma/e0f4651716c7d84f.png',
      categoryId: 1,
      categoryName: 'Văn học',
      categorySlug: 'van-hoc',
      authors: ['Tác giả A'],
      availableStock: 8,
      reviewCount: 1,
      averageRating: 5,
      soldQuantity: 1,
    },
    {
      id: 2,
      title: 'Sách mẫu B',
      price: 67200,
      coverImageUrl: '/figma/d6addfb27393c8ec.png',
      categoryId: 2,
      categoryName: 'Kinh tế',
      categorySlug: 'kinh-te',
      authors: ['Tác giả B'],
      availableStock: 3,
      reviewCount: 0,
      averageRating: null,
      soldQuantity: 0,
    },
  ]
  let customer = false
  const favorites = new Set()
  const profile = {
    fullName: 'Khách kiểm thử',
    email: 'test@example.invalid',
    phoneNumber: '0901234567',
  }
  const address = {
    id: 1,
    receiverName: 'Khách kiểm thử',
    phone: '0901234567',
    province: 'Hải Phòng',
    district: 'Lê Chân',
    ward: 'An Biên',
    addressLine: '1 Địa chỉ mẫu',
    isDefault: true,
  }
  const promotion = {
    code: 'BOOK20',
    discountType: 'PERCENT',
    discountValue: 20,
    minOrderAmount: 1,
    endAt: '2090-01-01T00:00:00Z',
  }
  const quantities = new Map()
  function cart() {
    const items = books
      .filter((b) => quantities.has(b.id))
      .map((b) => ({
        bookId: b.id,
        title: b.title,
        isbn: null,
        coverImageUrl: b.coverImageUrl,
        unitPrice: b.price,
        quantity: quantities.get(b.id),
        lineTotal: b.price * quantities.get(b.id),
        availableStock: b.availableStock,
        bookStatus: 'Active',
        isAvailable: true,
      }))
    return {
      items,
      totalQuantity: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.lineTotal, 0),
    }
  }
  await context.route('**/api/**', async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname,
      m = req.method()
    const headers = {
      'access-control-allow-origin': url,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    }
    const send = (data, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(data),
      })
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (p === '/api/auth/me')
      return customer
        ? send({
            userId: 1,
            fullName: 'Khách kiểm thử',
            email: 'test@example.invalid',
            role: 'Customer',
          })
        : send({}, 401)
    if (p === '/api/auth/csrf-token')
      return send({ csrfToken: 'fixture-token', headerName: 'X-CSRF-TOKEN' })
    if (p === '/api/auth/logout') {
      customer = false
      return send({ message: 'Đã đăng xuất' })
    }
    if (p === '/api/account/profile') return send(profile)
    if (p === '/api/account/addresses') return send([address])
    if (p === '/api/account/favorites') return send([...favorites])
    if (/^\/api\/account\/favorites\/\d+$/.test(p)) {
      const id = Number(p.split('/').pop())
      if (m === 'PUT') favorites.add(id)
      if (m === 'DELETE') favorites.delete(id)
      return route.fulfill({ status: 204, headers })
    }
    if (/^\/api\/books\/\d+\/reviews$/.test(p))
      return send({
        items: [],
        totalCount: 0,
        averageRating: null,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      })
    if (/^\/api\/account\/reviews\/\d+$/.test(p))
      return send({ eligible: false, review: null })
    if (p === '/api/promotions/active') return send([promotion])
    if (p === '/api/promotions/quote') {
      const a = req.postDataJSON()
      const subtotal = books
        .filter((b) => a.selectedBookIds.includes(b.id))
        .reduce((n, b) => n + b.price * (quantities.get(b.id) || 0), 0)
      const discountAmount = Math.floor(subtotal * 0.2)
      return send({
        code: promotion.code,
        subtotal,
        shippingFee: 25000,
        discountAmount,
        totalAmount: subtotal + 25000 - discountAmount,
      })
    }
    if (p === '/api/banners') return send([])
    if (/^\/api\/books\/\d+\/preview$/.test(p)) {
      const id = Number(p.split('/')[3])
      const b = books.find((item) => item.id === id)
      return b
        ? send({ bookId: b.id, bookTitle: b.title, pages: [] })
        : send({}, 404)
    }
    if (p === '/api/categories') return send(category)
    if (p === '/api/books') {
      let data = books.filter(
        (b) =>
          (!u.searchParams.get('categorySlug') ||
            b.categorySlug === u.searchParams.get('categorySlug')) &&
          (!u.searchParams.get('categoryId') ||
            b.categoryId === Number(u.searchParams.get('categoryId'))) &&
          (!u.searchParams.get('search') ||
            b.title
              .toLowerCase()
              .includes(u.searchParams.get('search').toLowerCase())),
      )
      if (u.searchParams.get('sort') === 'best_selling')
        data = data.filter((b) => b.soldQuantity > 0)
      return send({
        items: data,
        totalCount: data.length,
        page: 1,
        pageSize: 50,
        totalPages: 1,
      })
    }
    if (/^\/api\/books\/\d+$/.test(p)) {
      const b = books.find((b) => b.id === Number(p.split('/').pop()))
      if (!b) return send({}, 404)
      return send({
        ...b,
        authors: b.authors.map((name, i) => ({ id: i + 1, name })),
        isbn: '12345',
        description: 'Dữ liệu kiểm thử',
        publicationYear: 2026,
        pages: 120,
        publisherId: 1,
        publisherName: 'Nhà xuất bản mẫu',
        hasPreview: false,
        previewPageCount: 0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      })
    }
    if (p === '/api/cart' && m === 'GET') return send(cart())
    if (p === '/api/cart/items' && m === 'POST') {
      const a = req.postDataJSON()
      quantities.set(a.bookId, (quantities.get(a.bookId) || 0) + a.quantity)
      return send(cart())
    }
    if (/^\/api\/cart\/items\/\d+$/.test(p)) {
      const id = Number(p.split('/').pop())
      if (m === 'PUT') quantities.set(id, req.postDataJSON().quantity)
      if (m === 'DELETE') quantities.delete(id)
      return send(cart())
    }
    if (p === '/api/settings/shipping-fee')
      return send({
        key: 'ShippingFee',
        shippingFee: 25000,
        description: null,
        updatedAt: '2026-01-01T00:00:00Z',
      })
    if (p === '/api/orders/my')
      return send({
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      })
    unsupported.push(m + ' ' + p)
    return send({ message: 'Unexpected fixture request' }, 404)
  })
  const shot = async (name) => {
    if (evidence) {
      await mkdir(evidence, { recursive: true })
      await page.screenshot({
        path: path.join(evidence, name),
        fullPage: false,
      })
    }
  }
  await page.goto(url + '/#/')
  await page.locator('.bk-book').first().waitFor()
  assert.equal(await page.locator('.bk-head').count(), 1)
  assert.equal(await page.locator('.bk-footer-grid>div').count(), 4)
  const geom = await page.locator('.bk-hero').boundingBox()
  console.log('hero geometry', geom)
  await shot('00-home-debug.png')
  assert(geom.width >= 1100 && geom.width <= 1250, 'desktop hero width')
  const t = await page.locator('.bk-hero-track').getAttribute('style')
  await page.waitForFunction(
    (prev) =>
      document.querySelector('.bk-hero-track')?.getAttribute('style') !== prev,
    t,
    { timeout: 6500 },
  )
  ok('Header/footer, 1200px hero and automatic banner transition')
  await shot('01-home-fixture.png')
  await page.locator('.bk-cat-menu button').click()
  await page.locator('.bk-menu a').filter({ hasText: 'Văn học' }).click()
  await page.locator('.bk-catalog-grid .bk-book').first().waitFor()
  assert.equal(await page.locator('.bk-catalog-grid .bk-book').count(), 1)
  ok('Category dropdown opens filtered catalog')
  await shot('02-catalog-fixture.png')
  await page.locator('.bk-search input').fill('Sách mẫu B')
  await page.locator('.bk-search').evaluate((form) => form.requestSubmit())
  await page.waitForURL('**/#/books?search=*')
  await page
    .locator('.bk-catalog-grid .bk-book-title')
    .filter({ hasText: 'Sách mẫu B' })
    .waitFor()
  assert.equal(await page.locator('.bk-catalog-grid .bk-book').count(), 1)
  ok('Search routes and matches real API query contract')
  await page.locator('.bk-catalog-grid .bk-book-title').click()
  await page.locator('.bk-detail-top').waitFor()
  await page.getByRole('button', { name: 'Thêm vào giỏ', exact: true }).click()
  await page.waitForURL('**/#/login?redirect=*')
  ok('Guest cart action redirects to login')
  customer = true
  await page.goto(url + '/#/books/1')
  await page.reload()
  await page.locator('.bk-detail-top').waitFor()
  await page.locator('.bk-head-actions').getByText('Khách kiểm thử').waitFor()
  await page.getByRole('button', { name: 'Tăng số lượng', exact: true }).click()
  await page.getByRole('button', { name: 'Thêm vào giỏ', exact: true }).click()
  await page.waitForFunction(
    () => document.querySelector('.bk-cart-icon b')?.textContent === '2',
  )
  assert.equal(quantities.get(1), 2)
  ok('Logged-in customer adds quantity 2 using original cart API')
  await page.locator('.bk-heart-inline').click()
  await page.waitForFunction(
    () =>
      document
        .querySelector('.bk-heart-inline')
        ?.getAttribute('aria-pressed') === 'true',
  )
  assert(favorites.has(1))
  await shot('03-detail-fixture.png')
  await page.goto(url + '/#/favorites')
  await page.locator('.bk-favorite-grid .bk-book').first().waitFor()
  ok('Favorite saved and rendered in account card grid')
  await page.goto(url + '/#/account')
  await page.locator('.bk-profile-card input').first().waitFor()
  assert.equal(
    await page.locator('.bk-profile-card input').first().inputValue(),
    profile.fullName,
  )
  await page.goto(url + '/#/addresses')
  await page.getByText('1 Địa chỉ mẫu', { exact: false }).waitFor()
  ok('Account and saved address render API fixture')
  await page.goto(url + '/#/books/2')
  await page.locator('.bk-detail-top').waitFor()
  await page.getByRole('button', { name: 'Thêm vào giỏ', exact: true }).click()
  await page.waitForFunction(
    () => document.querySelector('.bk-cart-icon b')?.textContent === '3',
  )
  await page.locator('.bk-cart-icon').click()
  await page.waitForURL('**/#/cart')
  await page.getByRole('checkbox', { name: 'Chọn Sách mẫu B' }).uncheck()
  await page.getByRole('textbox', { name: 'Mã ưu đãi' }).fill('BOOK20')
  await page.getByRole('button', { name: 'Áp dụng', exact: true }).click()
  await page.getByText('Đã áp dụng mã BOOK20', { exact: true }).waitFor()
  await shot('04-cart-fixture.png')
  await page
    .getByRole('link', { name: 'Tiến hành thanh toán', exact: true })
    .click()
  await page.waitForURL('**/#/checkout?selected=1&voucher=BOOK20')
  await page.locator('input[name="receiverName"]').waitFor()
  assert.equal(
    await page.locator('input[name="receiverName"]').inputValue(),
    address.receiverName,
  )
  await page.getByText('Đã áp dụng mã BOOK20', { exact: true }).waitFor()
  assert.equal(await page.locator('.bk-checkout-items>div').count(), 1)
  ok('Selected checkout and voucher carry over; saved address prefilled')
  await shot('05-checkout-fixture.png')
  await page.goto(url + '/#/offers')
  await page.getByRole('heading', { name: 'BOOK20', exact: true }).waitFor()
  ok('Active promotions displayed from API fixture')
  await page.goto(url + '/#/reading')
  await page.locator('.bk-feature-article').waitFor()
  ok('Reading page accessible')
  await page.goto(url + '/#/')
  await page.locator('.bk-book').first().waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth + 2,
  )
  if (overflow) {
    console.log(
      'overflow nodes',
      await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .map((e) => ({
            cls: e.className,
            tag: e.tagName,
            right: e.getBoundingClientRect().right,
            width: e.getBoundingClientRect().width,
          }))
          .filter((e) => e.right > innerWidth + 2)
          .slice(0, 22),
      ),
    )
    await shot('00-mobile-debug.png')
  }
  assert.equal(overflow, false, 'mobile horizontal overflow')
  await shot('06-mobile-fixture.png')
  ok('Mobile layout has no document horizontal overflow')
  assert.deepEqual(errors, [])
  assert.deepEqual(unsupported, [])
  ok('No browser JS errors or unexpected API requests')
  console.log(
    'ALL ' + checks.length + ' CHECKS PASSED (mock API; no database writes)',
  )
} finally {
  if (browser) await browser.close()
  vite.kill()
}
