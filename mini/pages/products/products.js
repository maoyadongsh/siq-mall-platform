const { request } = require('../../utils/api')
Page({
  data: { rows: [], query: '', category: '', sort: 'newest', page: 1, totalPages: 1, loading: false, error: '' },
  onLoad(options) {
    this.setData({ query: options.q || '', category: options.category || '' })
    this.load()
  },
  async load(append = false) {
    if (append && (this.data.loading || this.data.page >= this.data.totalPages)) return
    const generation = this.generation = (this.generation || 0) + 1
    const page = append ? this.data.page + 1 : 1
    if (!append) {
      this.activeQuery = this.data.query
      this.setData({ rows: [], page: 0, totalPages: 0 })
    }
    this.setData({ loading: true, error: '' })
    try {
      const data = await request({ path: `/products/?q=${encodeURIComponent(this.activeQuery || '')}&category=${this.data.category}&sort=${this.data.sort}&page=${page}&page_size=20`, auth: false })
      if (generation !== this.generation) return
      const results = data.results.map((item) => ({
        ...item,
        display_price: Math.min(...item.skus.map((sku) => Number(sku.price))).toFixed(2),
      }))
      this.setData({ page, rows: append ? this.data.rows.concat(results) : results, totalPages: data.total_pages, loading: false })
    } catch (error) {
      if (generation !== this.generation) return
      this.setData({ error: error.message, loading: false })
    }
  },
  onQuery(event) { this.setData({ query: event.detail.value }) },
  onSearch() { return this.load() },
  onSort(event) { this.setData({ sort: event.currentTarget.dataset.value }); return this.load() },
  onRetry() { return this.load(this.data.rows.length > 0) },
  onReachBottom() {
    return this.load(true)
  },
  onPullDownRefresh() { return this.load().finally(() => wx.stopPullDownRefresh()) },
})
