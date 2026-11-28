const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.SIQ_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
    const origin = process.env.SIQ_BROWSER_URL
    const page = await ctx.newPage()
    await page.goto(origin + '/login')
    await page.locator('[name=identifier]').fill('accept_operator')
    await page.locator('[name=password]').fill(process.env.SIQ_TEST_PASSWORD)
    await page.locator('[type=submit]').click()
    await page.getByRole('link', { name: '运营工作台' }).click()
    await page.getByRole('link', { name: '商品管理' }).click()
    await page.getByRole('button', { name: '新建商品' }).click()
    await page.locator('.draft').getByLabel('商品名称', { exact: true }).fill('测试茶杯')
    await page.getByLabel('分类', { exact: true }).fill('茶具')
    await page.getByLabel('规格名称').fill('青绿')
    await page.getByLabel('售价').fill('99')
    await page.getByLabel('可售库存').fill('3')
    await page.getByRole('button', { name: '添加规格' }).click()
    await page.getByLabel('规格名称').last().fill('暖白')
    await page.getByLabel('售价').last().fill('129')
    await page.getByRole('button', { name: '保存草稿' }).click()
    await page.getByRole('link', { name: '维护商品' }).click()
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 40
      canvas.height = 30
      canvas.getContext('2d').fillRect(0, 0, 40, 30)
      return canvas.toDataURL('image/png').split(',')[1]
    })
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'cup.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
    await page.getByRole('button', { name: '保存商品信息' }).click()
    await page.getByText('商品信息已保存', { exact: true }).waitFor()
    const variant = page
      .locator('.variant-editor')
      .filter({ has: page.getByRole('heading', { name: '青绿' }) })
    await variant.getByLabel('售价').fill('109')
    await variant.getByLabel('修改原因').fill('补货调价')
    await variant.getByRole('button', { name: '保存规格' }).click()
    await variant.getByText('规格已保存', { exact: true }).waitFor()
    await variant.getByLabel('库存调整量').fill('2')
    await variant.getByLabel('调整原因').fill('到货盘点')
    await page.route(
      '**/stock-adjustments/',
      async (route) => {
        await route.fetch()
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await variant.getByRole('button', { name: '登记库存调整' }).click()
    await variant.getByRole('button', { name: '确认上次库存调整结果' }).click()
    await variant.getByText('可售库存 5', { exact: true }).waitFor()
    await variant.getByRole('listitem').first().waitFor()
    assert.equal(await variant.getByRole('listitem').count(), 1)
    await page.getByRole('link', { name: '返回商品管理' }).click()
    await page.getByRole('button', { name: '上架', exact: true }).click()
    await page.getByText('在售', { exact: true }).waitFor()
    const searchBox = page.getByPlaceholder('搜索商品名称')
    await searchBox.fill('测试茶杯')
    const filtered = page.waitForResponse(r =>
      new URL(r.url()).pathname.endsWith('/ops/products/') &&
      new URL(r.url()).searchParams.get('q') === '测试茶杯')
    await searchBox.press('Enter')
    assert.equal((await filtered).status(), 200)
    await page.reload()
    await page.getByRole('link', { name: '维护商品' }).waitFor()
    assert.equal(await searchBox.inputValue(), '测试茶杯')
    console.log('PASS ops product search and reload retain query')
    const shop = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await shop.goto(origin)
    await shop.getByRole('link', { name: /查看.*规格/ }).click()
    await shop.locator('img.product-cover').evaluate((img) => img.decode())
    assert.equal(await shop.locator('img.product-cover').evaluate((img) => img.naturalWidth), 40)
    await shop.getByRole('button', { name: '青绿' }).click()
    await shop.locator('.product-detail__price').getByText('¥109.00', { exact: true }).waitFor()
    await shop.getByText('当前规格有货', { exact: true }).waitFor()
    await shop.setViewportSize({ width: 375, height: 812 })
    await shop.getByRole('button', { name: /暖白/ }).click()
    await shop.locator('.product-detail__price').getByText('¥129.00', { exact: true }).waitFor()
    await shop.getByText('当前规格暂时缺货', { exact: true }).waitFor()
    await page.getByRole('button', { name: '下架', exact: true }).click()
    await page.getByText('已下架', { exact: true }).waitFor()
    await shop.reload()
    await shop.getByText('商品已下架或不存在', { exact: false }).waitFor()
    console.log('PASS catalog desktop/mobile publish/SKU/unpublish')
    await page.goto(origin + '/account/addresses')
    await page.getByRole('button', { name: '新建地址' }).click()
    await page.getByLabel('收件人').fill('测试用户')
    await page.getByLabel('联系电话').fill('13800000000')
    await page.getByLabel('省份').selectOption({ label: '浙江省' })
    await page.getByLabel('城市').selectOption({ label: '杭州市' })
    await page.getByLabel('区县').selectOption({ label: '西湖区' })
    await page.getByLabel('详细地址').fill('样例路1号')
    await page.getByRole('button', { name: '创建地址' }).click()
    await page.getByText('地址已创建', { exact: true }).waitFor()
    const tab = await ctx.newPage()
    await tab.goto(origin + '/account/addresses')
    for (const p of [page, tab]) await p.getByRole('button', { name: '编辑', exact: true }).click()
    await page.getByLabel('详细地址').fill('修改甲')
    await page.getByRole('button', { name: '保存修改' }).click()
    await page.getByText('地址已更新', { exact: true }).waitFor()
    await tab.getByLabel('详细地址').fill('修改乙')
    const conflict = tab.waitForResponse(
      (r) => r.request().method() === 'PATCH' && r.status() === 409,
    )
    await tab.getByRole('button', { name: '保存修改' }).click()
    await conflict
    assert.equal(await tab.getByLabel('详细地址').inputValue(), '修改乙')
    console.log('PASS address cascading fields + stale edit retained')
    let active = 0,
      peak = 0,
      requests = 0
    let started
    const seen = new Promise((r) => (started = r))
    await ctx.route('**/auth/web/refresh/', async (route) => {
      active++
      peak = Math.max(active, peak)
      if (++requests === 1) {
        started()
        await new Promise((r) => setTimeout(r, 11000))
      }
      try {
        const resp = await route.fetch()
        await route.fulfill({ response: resp })
      } finally {
        active--
      }
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await seen
    await new Promise((r) => setTimeout(r, 10100))
    await tab.reload({ waitUntil: 'domcontentloaded' })
    for (const p of [page, tab]) await p.getByRole('button', { name: '新建地址' }).waitFor()
    assert.equal(peak, 1)
    assert.equal(requests, 2)
    console.log('PASS two-tab fallback 11s refresh')
    await page.goto(origin + '/ops/products')
    await page.getByRole('button', { name: '上架', exact: true }).click()
    await page.getByText('在售', { exact: true }).waitFor()
    await shop.goto(origin)
    await shop.getByRole('link', { name: /查看.*规格/ }).click()
    await shop.getByRole('button', { name: '青绿' }).click()
    await shop.getByRole('button', { name: '加入购物车' }).click()
    await shop.getByText('已加入购物车', { exact: false }).waitFor()
    await shop.getByRole('link', { name: '去购物车查看' }).click()
    await shop.getByRole('link', { name: '登录并合并购物车' }).click()
    await shop.locator('[name=identifier]').fill('accept_operator')
    await shop.locator('[name=password]').fill(process.env.SIQ_TEST_PASSWORD)
    await shop.route(
      '**/carts/merge/',
      async (route) => {
        await route.fetch()
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.locator('[type=submit]').click()
    await shop.getByRole('button', { name: '重新核对并合并' }).click()
    await shop.getByRole('link', { name: /结算预览/ }).waitFor()
    assert.equal(await shop.getByLabel('数量', { exact: true }).inputValue(), '1')
    await shop.locator('.cart-line__price').getByText('¥109.00', { exact: true }).waitFor()
    await page.getByRole('link', { name: '维护商品' }).click()
    const edit = page
      .locator('.variant-editor')
      .filter({ has: page.getByRole('heading', { name: '青绿' }) })
    await edit.getByLabel('售价').fill('129')
    await edit.getByLabel('修改原因').fill('报价变更验证')
    await edit.getByRole('button', { name: '保存规格' }).click()
    await edit.getByText('规格已保存', { exact: true }).waitFor()
    await shop.getByRole('link', { name: /结算预览/ }).click()
    await shop.getByText('报价已更新', { exact: false }).waitFor()
    await shop.getByText('¥0.00', { exact: true }).waitFor()
    await shop.getByText('¥129.00', { exact: true }).last().waitFor()
    console.log('PASS guest cart -> sign in -> merge -> repriced checkout')
    // Exercise the real unknown-coupon response, then the coupon business conflicts.
    for (const reason of [null, '已过期', '已被待付款订单占用', '适用商品金额未达门槛']) {
      if (reason) {
        await shop.route('**/checkout/quote/', route => route.fulfill({
          status: 409, json: { code: 60002, message: reason, data: null },
        }), { times: 1 })
      }
      await shop.goto(origin + '/checkout?coupon=99999')
      const notice = shop.locator('.checkout__notice')
      await notice.waitFor()
      if (reason) assert.ok((await notice.innerText()).includes(reason))
      assert.equal(await shop.getByRole('button', {name: '确认金额并提交订单'}).count(), 0)
      await shop.getByRole('button', {name: '取消用券并重新试算'}).click()
      await shop.locator('.checkout__total dd').filter({hasText: /^¥129\.00$/}).waitFor()
      assert.equal(await shop.getByLabel('结算优惠券').inputValue(), '')
      assert.equal(new URL(shop.url()).searchParams.has('coupon'), false)
    }
    console.log('PASS invalid coupon -> remove -> new quote -> explicit confirmation')
    await shop.route(
      '**/api/v1/orders/',
      async (route) => {
        assert.equal(route.request().method(), 'POST')
        const response = await route.fetch()
        assert.equal(response.status(), 201)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.getByRole('button', { name: '确认金额并提交订单' }).click()
    await shop.getByRole('button', { name: '找回上次提交的订单' }).click()
    await shop.getByRole('heading', { name: '待付款', exact: true }).waitFor()
    const no = new URL(shop.url()).pathname.split('/').pop()
    await shop.getByRole('button', { name: '进入模拟支付' }).click()
    await shop.getByRole('button', { name: '模拟付款失败' }).click()
    await shop.getByText('上次模拟付款失败', { exact: false }).waitFor()
    await shop.getByRole('button', { name: '进入模拟支付' }).click()
    let paymentSuccessPosts = 0
    shop.on('request', (request) => {
      if (request.method() === 'POST' && /\/payments\/[^/]+\/simulate\/$/.test(new URL(request.url()).pathname)) paymentSuccessPosts++
    })
    await shop.route(
      '**/payments/*/simulate/',
      async (route) => {
        assert.equal((await route.fetch()).status(), 200)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.getByRole('button', { name: '模拟付款成功' }).click()
    await shop.getByRole('button', { name: '核对上次操作结果' }).click()
    await shop.getByRole('heading', { name: '待发货', exact: true }).waitFor()
    assert.equal(paymentSuccessPosts, 1)
    await page.goto(origin + '/ops/orders')
    await page.getByLabel('订单号', { exact: true }).fill(no)
    await page.getByRole('button', { name: '查询订单', exact: true }).click()
    await page.getByRole('link', { name: '查看并处理' }).click()
    await page.getByLabel('承运商').fill('演示物流')
    await page.getByLabel('物流单号').fill('DEMO-SMOKE')
    await page.getByRole('button', { name: '确认整单发货' }).click()
    await page.getByRole('heading', { name: '待收货', exact: true }).waitFor()
    await shop.reload()
    await shop.getByRole('button', { name: '确认收货', exact: true }).click()
    await shop.getByRole('button', { name: '已收到商品，完成订单' }).click()
    await shop.getByRole('heading', { name: '已完成', exact: true }).waitFor()
    await shop.goto(origin + '/account')
    await shop.getByRole('link', { name: '我的订单与交易记录' }).click()
    assert.equal(
      await shop
        .getByRole('link', { name: '查看订单' })
        .waitFor()
        .then(() => shop.getByRole('link', { name: '查看订单' }).count()),
      1,
    )
    console.log(
      'PASS lost order response -> recover -> failed payment -> retry -> ship -> receive -> history',
    )
    await shop.goto(origin)
    await shop.getByRole('link', { name: /查看.*规格/ }).click()
    await shop.getByRole('button', { name: '青绿' }).click()
    await shop.getByRole('button', { name: '加入购物车' }).click()
    await shop.getByText('已加入购物车', { exact: false }).waitFor()
    await shop.getByRole('link', { name: '去购物车查看' }).click()
    await shop.getByRole('link', { name: /结算预览/ }).click()
    await shop.getByRole('button', { name: '确认金额并提交订单' }).click()
    await shop.getByRole('heading', { name: '待付款', exact: true }).waitFor()
    await page.goto(origin + '/ops/coupons')
    await page.getByRole('button', { name: '新建优惠券' }).click()
    await page.getByLabel('券名称').fill('春日满129减20')
    await page.getByRole('button', { name: '保存草稿' }).click()
    await page.getByRole('button', { name: '发布', exact: true }).click()
    await page.getByLabel('操作原因').fill('领券验收')
    await page.getByRole('button', { name: '确认发布' }).click()
    await page.getByText('发放中', { exact: true }).waitFor()
    await shop.goto(origin + '/coupons')
    await shop.route(
      '**/coupons/*/claim/',
      async (route) => {
        assert.equal((await route.fetch()).status(), 201)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.getByRole('button', { name: '领取优惠券' }).click()
    await shop.getByRole('button', { name: '领取优惠券' }).click()
    await shop.getByText('已领取「春日满129减20」', { exact: false }).waitFor()
    await page.getByRole('button', { name: '停止领取' }).click()
    await page.getByLabel('操作原因').fill('结束发放')
    await page.getByRole('button', { name: '确认停领' }).click()
    await page.getByText('已停领', { exact: true }).waitFor()
    async function useCoupon() {
      await shop.goto(origin)
      await shop.getByRole('link', { name: /查看.*规格/ }).click()
      await shop.getByRole('button', { name: '青绿' }).click()
      await shop.getByRole('button', { name: '加入购物车' }).click()
      await shop.getByText('已加入购物车', { exact: false }).waitFor()
      await shop.getByRole('link', { name: '去购物车查看' }).click()
      await shop.getByRole('link', { name: /结算预览/ }).click()
      await shop.getByLabel('结算优惠券').selectOption({ label: '春日满129减20 · 可减 ¥20.00' })
      await shop.locator('.checkout__total dd').filter({ hasText: /^¥109\.00$/ }).waitFor()
      await shop.getByRole('button', { name: '确认金额并提交订单' }).click()
      await shop.getByText('已减 ¥20.00', { exact: false }).waitFor()
    }
    await useCoupon()
    await shop.getByRole('button', { name: '取消订单', exact: true }).click()
    let cancelPosts = 0
    shop.on('request', (request) => {
      if (request.method() === 'POST' && /\/orders\/[^/]+\/cancel\/$/.test(new URL(request.url()).pathname)) cancelPosts++
    })
    await shop.route(
      '**/orders/*/cancel/',
      async (route) => {
        assert.equal((await route.fetch()).status(), 200)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.getByRole('button', { name: '确认取消并释放库存' }).click()
    await shop.getByRole('button', { name: '核对上次操作结果' }).click()
    await shop.getByRole('heading', { name: '已取消', exact: true }).waitFor()
    assert.equal(cancelPosts, 1)
    await useCoupon()
    await shop.getByRole('button', { name: '进入模拟支付' }).click()
    await shop.getByRole('button', { name: '模拟付款成功' }).click()
    await shop.getByRole('heading', { name: '待发货', exact: true }).waitFor()
    await shop.goto(origin + '/account/coupons')
    await shop.getByLabel('券状态').selectOption('used')
    await shop.getByRole('heading', { name: '春日满129减20' }).waitFor()
    console.log(
      'PASS coupon publish -> claim retry -> stop -> select -> release -> reuse -> redeem',
    )

    await shop.goto(origin + '/orders/' + no)
    await shop.getByRole('link', { name: '评价商品与查看审核结果' }).click()
    await shop.getByRole('radio', { name: '1 星', exact: true }).check()
    await shop.getByLabel('评价内容').fill('杯子比预想的小')
    await shop.route(
      '**/api/v1/reviews/',
      async (route) => {
        assert.equal((await route.fetch()).status(), 201)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.getByRole('button', { name: '提交评价' }).click()
    await shop.getByRole('button', { name: '提交评价' }).click()
    await shop.getByText('评价已提交，等待审核', { exact: true }).waitFor()
    const guest = await browser.newPage({ viewport: { width: 375, height: 812 } })
    await guest.clock.install()
    await guest.goto(origin)
    await guest.getByRole('link', { name: /查看.*规格/ }).click()
    await guest.getByText('暂无公开评价。', { exact: true }).waitFor()
    const staff = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await staff.goto(origin + '/login')
    await staff.locator('[name=identifier]').fill('accept_moderator')
    await staff.locator('[name=password]').fill(process.env.SIQ_TEST_PASSWORD)
    await staff.locator('[type=submit]').click()
    await staff.getByRole('link', { name: '运营工作台' }).click()
    await staff.getByRole('link', { name: '评价审核' }).click()
    await staff.getByRole('button', { name: '公开评价' }).click()
    await staff.getByRole('button', { name: '确认公开' }).click()
    await staff.getByText('审核已保存', { exact: true }).waitFor()
    await guest.bringToFront()
    await guest.clock.fastForward(46000)
    await guest.getByText('杯子比预想的小', { exact: true }).waitFor()
    await guest.getByText('1.0 / 5', { exact: true }).waitFor()
    await staff.getByLabel('审核状态').selectOption('approved')
    await staff.getByRole('button', { name: '筛选' }).click()
    await staff.getByRole('button', { name: '隐藏评价' }).click()
    await staff.getByLabel('审核原因', { exact: false }).fill('演示撤回')
    await staff.getByRole('button', { name: '确认隐藏' }).click()
    await staff.getByText('当前筛选下没有评价。', { exact: true }).waitFor()
    await guest.bringToFront()
    await guest.clock.fastForward(46000)
    await guest.getByText('暂无公开评价。', { exact: true }).waitFor()
    await shop.goto(origin + '/account/reviews')
    await shop.getByText('审核说明：演示撤回', { exact: true }).waitFor()
    console.log(
      'PASS review lost response -> retry -> moderator publishes low rating -> public score -> hide -> buyer reason',
    )

    await page.goto(origin + '/ops/notification-templates')
    await page.setViewportSize({ width: 1440, height: 900 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await page.locator('.template-list button').filter({ hasText: 'order.paid' }).first().click()
    await page.getByLabel('标题', { exact: true }).fill('支付成功提醒 {order_no}')
    await page.getByLabel('正文', { exact: true }).fill('订单 {order_no} 已完成模拟支付，请查看履约动态。')
    await page.getByRole('button', { name: '保存为新版本' }).click()
    await page.getByRole('button', { name: '启用此版本' }).click()
    await page.getByText('新版本已启用，后续事件将使用此模板。', { exact: true }).waitFor()
    console.log('PASS notification template draft -> server preview -> activate')

    await shop.goto(origin + '/messages')
    await shop
      .getByRole('heading', { name: '评价审核结果已更新' })
      .nth(1)
      .waitFor({ timeout: 40000 })
    await shop.getByRole('button', { name: '全部已读' }).click()
    await shop.getByText(/已处理 \d+ 条消息/).waitFor()
    await shop.reload()
    assert.equal(await shop.getByRole('button', { name: '查看并标为已读' }).count(), 0)
    await shop.getByRole('button', { name: '订单', exact: true }).click()
    for (const width of [1440, 375]) {
      await shop.setViewportSize({ width, height: 844 })
      assert.equal(await shop.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    }
    await shop.getByRole('button', { name: '查看关联内容' }).first().click()
    await shop.waitForURL(/\/orders\//)
    console.log('PASS inbox order/review delivery -> read all -> business target')

    await page.goto(origin + '/ops/cms')
    await page.getByRole('button', { name: '新建内容' }).click()
    await page.locator('.cms-create select').selectOption('banner')
    await page.getByLabel('标题', { exact: true }).fill('首页横幅')
    await page.getByRole('button', { name: '保存草稿并编辑' }).click()
    await page.getByRole('heading', { name: '内容块', exact: true }).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await page.getByLabel('正文', { exact: true }).fill('春季真实Banner')
    await page.getByRole('button', { name: '保存草稿', exact: true }).click()
    await page.getByText('草稿已保存为新版本，线上内容未改变。', { exact: true }).waitFor()
    await page.locator('.cms-preview-panel__canvas').getByText('春季真实Banner', { exact: true }).waitFor()
    await page.route(
      '**/ops/cms/*/publish/',
      async (route) => {
        assert.equal((await route.fetch()).status(), 200)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await page.getByRole('button', { name: '发布内容', exact: true }).click()
    await page.getByRole('button', { name: '发布内容', exact: true }).click()
    await page.getByText('版本已发布，首页缓存已失效。', { exact: true }).waitFor()
    await guest.goto(origin)
    await guest.getByText('春季真实Banner', { exact: true }).waitFor()
    assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    await page.getByLabel('正文', { exact: true }).fill('未发布草稿不会公开')
    await page.getByRole('button', { name: '保存草稿', exact: true }).click()
    await guest.reload()
    await guest.getByText('春季真实Banner', { exact: true }).waitFor()
    assert.equal(await guest.getByText('未发布草稿不会公开', { exact: true }).count(), 0)
    await page.getByRole('button', { name: '发布内容', exact: true }).click()
    await page.getByText('版本已发布，首页缓存已失效。', { exact: true }).waitFor()
    await guest.reload()
    await guest.getByText('未发布草稿不会公开', { exact: true }).waitFor()
    await page.getByLabel('操作原因', { exact: true }).fill('验收下线')
    await page.getByRole('button', { name: '下线内容', exact: true }).click()
    await page.getByText('内容已下线，公开入口不再返回。', { exact: true }).waitFor()
    await guest.reload()
    await guest.getByText('当前可售商品', { exact: true }).waitFor()
    await guest.getByRole('link', { name: /查看.*规格/ }).first().waitFor()
    console.log('PASS CMS draft preview -> publish retry -> draft isolation -> unpublish -> product fallback')

    const socketFrames = []
    shop.on('websocket', ws => ws.on('framereceived', ({payload}) => {
      if (ws.url().includes('/ws/support/')) socketFrames.push(JSON.parse(String(payload)))
    }))
    await shop.goto(origin + '/support')
    await shop.getByRole('button', { name: '开始新会话' }).click()
    await shop.getByRole('heading', { name: /客服会话 #/ }).waitFor()
    const question = '商品还没收到怎么办'
    await shop.locator('#support-draft').fill(question)
    await shop.route(
      '**/api/v1/conversations/*/messages/',
      async (route) => {
        assert.equal((await route.fetch()).status(), 201)
        await route.abort('connectionreset')
      },
      { times: 1 },
    )
    await shop.getByRole('button', { name: '发送消息' }).click()
    await shop.getByRole('button', { name: '重试发送' }).click()
    await shop.locator('.support-message').filter({ hasText: question }).waitFor()
    assert.equal(await shop.locator('.support-message').filter({ hasText: question }).count(), 1)
    const supportUrl = shop.url()

    const agent = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await agent.goto(origin + '/login')
    await agent.locator('[name=identifier]').fill('accept_agent')
    await agent.locator('[name=password]').fill(process.env.SIQ_TEST_PASSWORD)
    await agent.locator('[type=submit]').click()
    await agent.getByRole('link', { name: '运营工作台' }).click()
    await agent.getByRole('link', { name: '客服工作台' }).click()
    await agent.locator('.ops-support header select').selectOption('pending')
    await agent.locator('.ops-support__queue button').first().waitFor()
    await agent.getByRole('button', { name: '分配给此客服' }).click()
    try {
      await agent.getByText('会话已分配，可由接待客服回复。', { exact: true }).waitFor()
    } catch (error) {
      console.error('SUPPORT_ASSIGN_STATE ' + JSON.stringify({
        alert: await agent.locator('[role=alert]').allTextContents(),
        status: await agent.locator('[role=status]').allTextContents(),
        queue: await agent.locator('.ops-support__queue').innerText(),
      }))
      throw error
    }
    await agent.getByText('接待客服 accept_agent', { exact: false }).waitFor()
    await agent.getByRole('heading', { name: /客服会话 #/ }).waitFor()
    assert.equal(await agent.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    const reply = '已为你查询订单，请稍等'
    await agent.locator('#support-draft').fill(reply)
    await agent.getByRole('button', { name: '发送消息' }).click()
    await agent.locator('.support-message').filter({ hasText: reply }).waitFor()
    await shop.bringToFront()
    await shop.getByText(reply, { exact: true }).waitFor({ timeout: 15000 })
    assert.ok(socketFrames.some(frame => frame.type === 'ready'), 'Chrome must complete the websocket handshake')
    assert.ok(socketFrames.some(frame => frame.type === 'message' && frame.message.body === reply),
      'The buyer must receive the reply as a WebSocket frame')
    console.log('PASS Chrome websocket ready and agent reply frame')
    // Reopen with ticket issuance unavailable to exercise HTTP polling independently.
    await shop.route('**/conversations/ws-ticket/', route => route.fulfill({
      status: 503, json: {code: 10000, message: '实时客服未启用', data: null},
    }))
    await shop.reload()
    await shop.getByText(reply, {exact: true}).waitFor()
    const followUp = '请核对补充回复'
    await agent.locator('#support-draft').fill(followUp)
    await agent.getByRole('button', { name: '发送消息' }).click()
    await shop.getByText(followUp, {exact: true}).waitFor({timeout: 15000})
    await shop.unroute('**/conversations/ws-ticket/')
    console.log('PASS ticket unavailable -> buyer receives reply by polling')
    await shop.locator('.support-message').filter({ hasText: question }).getByText('对方已读').waitFor()

    await shop.goto(origin + '/messages')
    await shop.getByRole('heading', { name: '客服已回复' }).first().waitFor({ timeout: 15000 })
    await shop.locator('article').filter({ hasText: '客服已回复' }).first().getByRole('button').click()
    await shop.waitForURL(/\/support\/\d+/)
    await shop.getByRole('button', { name: '关闭会话' }).click()
    await shop.getByText('会话已关闭，之后不能再发送消息。', { exact: true }).waitFor()
    await shop.getByRole('button', { name: '新开会话' }).click()
    await shop.waitForURL((url) => /\/support\/\d+/.test(url.pathname) && url.toString() !== supportUrl)
    await shop.getByRole('heading', { name: /客服会话 #/ }).waitFor()
    assert.notEqual(shop.url(), supportUrl)
    console.log('PASS support retry -> assign -> reply -> polling/read水位 -> inbox -> close/reopen')

    await page.goto(origin + '/ops/categories')
    await page.getByLabel('分类名称', { exact: true }).fill('厨房')
    await page.getByRole('button', { name: '创建分类', exact: true }).click()
    await page.getByText('分类已保存，公开树会按启停与父子关系更新。', { exact: true }).waitFor()
    await page.getByLabel('分类名称', { exact: true }).fill('水杯')
    await page.locator('.draft select').selectOption({ label: '厨房' })
    await page.getByRole('button', { name: '创建分类', exact: true }).click()
    await page.getByText('分类已保存，公开树会按启停与父子关系更新。', { exact: true }).waitFor()
    await guest.goto(origin)
    await guest.getByRole('link', { name: '厨房', exact: true }).click()
    await guest.getByRole('heading', { name: '找到适合日常的那一件', exact: true }).waitFor()
    await guest.getByRole('heading', { name: '没有找到相关商品', exact: true }).waitFor()
    console.log('PASS category parent/child maintenance -> public tree -> filtered list')

    const admin = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await admin.goto(origin + '/login')
    await admin.locator('[name=identifier]').fill('accept_access')
    await admin.locator('[name=password]').fill(process.env.SIQ_TEST_PASSWORD)
    await admin.locator('[type=submit]').click()
    await admin.getByRole('link', { name: '运营工作台' }).click()
    await admin.getByRole('link', { name: '用户与角色' }).click()
    await admin.getByRole('button', { name: /accept_role_target/ }).click()
    await admin.locator('.ops-access__editor label').filter({ hasText: 'support_agent' }).locator('input[type=checkbox]').check()
    await admin.getByLabel('变更原因', { exact: true }).fill('客服授权验收')
    await admin.getByRole('button', { name: '保存角色变更' }).click()
    await admin.getByText('角色已更新，目标用户的既有会话已撤销。', { exact: true }).waitFor()
    await admin.getByRole('link', { name: '运营审计' }).click()
    await admin.getByLabel('对象类型', { exact: true }).fill('user_role')
    await admin.getByRole('button', { name: '查询', exact: true }).click()
    await admin.getByText('user_role /', { exact: false }).first().waitFor()
    await admin.getByText('accept_access', { exact: true }).first().waitFor()
    await admin.getByText(/support_agent/).first().waitFor()
    await admin.goto(origin + '/ops')
    await admin.getByText('这里只显示当前账号权限内的工作，不展示虚构销售额或增长率。', { exact: true }).waitFor()
    console.log('PASS role update -> session revoke -> read-only audit -> scoped dashboard')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
