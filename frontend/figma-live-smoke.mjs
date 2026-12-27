import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
if (process.env.BOOKORY_LIVE_TEST !== "isolated-demo")
  throw Error(
    "Use only a dedicated preview database. Set BOOKORY_LIVE_TEST=isolated-demo explicitly.",
  );
const frontend = process.env.BOOKORY_LIVE_URL || "http://localhost:5173";
const api = process.env.BOOKORY_LIVE_API || "http://localhost:5002/api";
if (
  new URL(frontend).hostname !== "localhost" ||
  new URL(api).hostname !== "localhost" ||
  new URL(api).port !== "5002"
)
  throw Error("Live demo test requires local preview API port 5002");
const email = process.env.BOOKORY_TEST_EMAIL,
  password = process.env.BOOKORY_TEST_PASSWORD;
if (!email || !password || !email.endsWith("@example.test"))
  throw Error("Supply dedicated test-only credentials");
const evidence = process.env.BOOKORY_EVIDENCE_DIR;
const browser = await chromium.launch({ channel: "msedge", headless: true });
let checks = 0;
const ok = (s) => {
  checks++;
  console.log("PASS:", s);
};
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const errors = [],
    badImages = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.request().resourceType() === "image" && r.status() >= 400)
      badImages.push(r.url());
  });
  const shot = async (name) => {
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await page.screenshot({
        path: path.join(evidence, name),
        fullPage: false,
      });
    }
  };
  const get = async (p) => {
    const r = await page.request.get(api + p);
    assert(r.ok(), p + " " + r.status());
    return r.json();
  };
  await page.goto(frontend + "/#/");
  await page.locator(".bk-book").first().waitFor();
  const catalog = await get("/books?page=1&pageSize=50");
  assert(catalog.totalCount >= 2);
  for (const b of catalog.items) {
    if (b.coverImageUrl?.startsWith("/figma/"))
      assert(
        (await page.request.get(frontend + b.coverImageUrl)).ok(),
        b.title + " cover missing",
      );
  }
  ok("Real catalog API and all local book cover URLs");
  await shot("01-home-real.png");
  await page.goto(frontend + "/#/login");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("button[type=submit]").click();
  await page.locator(".bk-head-actions").waitFor({ timeout: 20000 });
  const me = await get("/auth/me");
  assert.equal(me.email, email);
  ok("Real customer login");
  await page.goto(frontend + "/#/account");
  await page.locator(".bk-profile-card input").first().waitFor();
  assert.equal(
    await page.locator(".bk-profile-card input").first().inputValue(),
    me.fullName,
  );
  await shot("02-profile-real.png");
  await page.goto(frontend + "/#/addresses");
  await page
    .getByRole("button", { name: "Thêm địa chỉ", exact: true })
    .waitFor();
  const addresses = await get("/account/addresses");
  assert(addresses.some((a) => a.isDefault));
  await page
    .getByText(addresses.find((a) => a.isDefault).addressLine, { exact: false })
    .first()
    .waitFor();
  await shot("03-address-real.png");
  await page.goto(frontend + "/#/orders");
  await page.locator(".bk-history-table table").waitFor();
  await shot("04-history-real.png");
  ok("Real profile, address and order-history table");
  const favoriteIds = await get("/account/favorites");
  const favBook =
    catalog.items.find((b) => favoriteIds.includes(b.id)) || catalog.items[0];
  await page.goto(frontend + "/#/books/" + favBook.id);
  await page.locator(".bk-detail-top").waitFor();
  const heart = page.locator(".bk-heart-inline").first();
  await heart.waitFor();
  await page.waitForFunction(
    () => !document.querySelector(".bk-heart-inline")?.disabled,
  );
  if ((await heart.getAttribute("aria-pressed")) !== "true") {
    await heart.click();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".bk-heart-inline")
          ?.getAttribute("aria-pressed") === "true",
    );
  }
  await page.goto(frontend + "/#/favorites");
  await page
    .locator(".bk-favorite-grid")
    .getByText(favBook.title, { exact: true })
    .first()
    .waitFor();
  await shot("05-favorites-real.png");
  ok("Real favorite stored, visible card and active heart");
  const sold = await get("/books?sort=best_selling&page=1&pageSize=12");
  assert(sold.items.some((b) => b.soldQuantity > 0));
  await page.goto(frontend + "/#/books?view=best");
  await page
    .locator(".bk-catalog-grid .bk-book-title")
    .filter({ hasText: sold.items[0].title })
    .first()
    .waitFor();
  await shot("06-best-real.png");
  await page.goto(frontend + "/#/books/" + sold.items[0].id);
  await page.locator("#detail-reviews h2").waitFor();
  await page.getByText("Khách hàng đã mua", { exact: true }).first().waitFor();
  await page.locator("#detail-reviews").scrollIntoViewIfNeeded();
  await shot("07-review-real.png");
  ok("Real bestseller and verified-purchase review displayed");
  await page.goto(frontend + "/#/offers");
  const promotions = await get("/promotions/active");
  assert(promotions.length);
  const promo =
    promotions.find((p) => p.code.startsWith("BOOK20")) || promotions[0];
  await page.getByRole("heading", { name: promo.code, exact: true }).waitFor();
  await shot("08-offers-real.png");
  ok("Public active voucher from real API");
  const before = await get("/cart");
  const available = catalog.items.filter((b) => b.availableStock > 2);
  for (const b of available
    .filter((x) => !before.items.some((y) => y.bookId === x.id))
    .slice(0, 2)) {
    const old = (await get("/cart")).totalQuantity;
    await page.goto(frontend + "/#/books/" + b.id);
    await page.locator(".bk-detail-top").waitFor();
    await page
      .locator(".bk-detail-actions")
      .getByRole("button", { name: "Thêm vào giỏ", exact: true })
      .click();
    await page.waitForFunction(
      (q) =>
        Number(document.querySelector(".bk-cart-icon b")?.textContent) >= q,
      old + 1,
    );
    if ((await get("/cart")).items.length >= 2) break;
  }
  const cart = await get("/cart");
  assert(cart.items.length >= 2);
  await page.goto(frontend + "/#/cart");
  await page.locator(".bk-cart-row").first().waitFor();
  const target = cart.items.find((i) => i.isAvailable);
  assert(target);
  for (const i of cart.items.filter(
    (i) => i.isAvailable && i.bookId !== target.bookId,
  ))
    await page
      .getByRole("checkbox", { name: "Chọn " + i.title, exact: true })
      .uncheck();
  await page.getByRole("textbox", { name: "Mã ưu đãi" }).fill(promo.code);
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await page
    .getByText("Đã áp dụng mã " + promo.code, { exact: true })
    .waitFor();
  await shot("09-cart-real.png");
  await page
    .getByRole("link", { name: "Tiến hành thanh toán", exact: true })
    .click();
  await page.locator("input[name=receiverName]").waitFor();
  assert.equal(
    await page.locator("input[name=receiverName]").inputValue(),
    addresses.find((a) => a.isDefault).receiverName,
  );
  assert.equal(await page.locator(".bk-checkout-items>div").count(), 1);
  await page
    .getByText("Đã áp dụng mã " + promo.code, { exact: true })
    .waitFor();
  await shot("10-checkout-real.png");
  ok("Cart selection, real voucher quote and saved address in checkout");
  const response = page.waitForResponse(
    (r) =>
      r.url() === api + "/orders/checkout" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  const r = await response;
  assert.equal(r.status(), 201);
  const order = await r.json();
  assert.equal(order.items.length, 1);
  assert.equal(order.items[0].bookId, target.bookId);
  assert(order.discountAmount > 0);
  await page.waitForURL("**/#/orders/" + order.id);
  await page.waitForTimeout(500);
  await shot("11-order-real.png");
  const after = await get("/cart");
  assert(!after.items.some((i) => i.bookId === target.bookId));
  assert(after.items.some((i) => i.bookId !== target.bookId));
  ok("Actual COD order created, only selected book removed");
  // Restore the test coupon use by cancelling this unpaid isolated demo order.
  const csrf = await get("/auth/csrf-token");
  const cancelled = await page.request.post(
    api + "/orders/" + order.id + "/cancel",
    { headers: { [csrf.headerName]: csrf.csrfToken } },
  );
  assert(cancelled.ok());
  assert.equal((await cancelled.json()).orderStatus, "CANCELLED");
  ok("Demo order cancelled to return voucher/reservation");
  if (process.env.BOOKORY_TEST_ADMIN_EMAIL) {
    const admin = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    });
    const ap = await admin.newPage();
    await ap.goto(frontend + "/#/login");
    await ap
      .locator("input[type=email]")
      .fill(process.env.BOOKORY_TEST_ADMIN_EMAIL);
    await ap.locator("input[type=password]").fill(password);
    await ap.locator("button[type=submit]").click();
    await ap.locator(".bk-head-actions").waitFor({ timeout: 20000 });
    await ap.goto(frontend + "/#/admin/promotions");
    await ap.getByRole("heading", { name: "Quản lý mã ưu đãi" }).waitFor();
    await ap.getByText(promo.code, { exact: true }).first().waitFor();
    if (evidence)
      await ap.screenshot({
        path: path.join(evidence, "12-admin-voucher-real.png"),
      });
    await admin.close();
    ok("Admin voucher table connected to actual API");
  }
  await page.goto(frontend + "/#/");
  await page.locator(".bk-book").first().waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 2,
    ),
    false,
  );
  await shot("13-mobile-real.png");
  ok("Mobile homepage no horizontal overflow");
  assert.deepEqual(errors, []);
  assert.deepEqual(badImages, []);
  ok("No page exceptions or missing catalog images");
  console.log("ALL " + checks + " LIVE BROWSER CHECKS PASSED");
} finally {
  await browser.close();
}
