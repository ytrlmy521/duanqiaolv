declare function defineAppConfig(config: Record<string, unknown>): Record<string, unknown>;

export default defineAppConfig({
  pages: [
    "pages/home/index",
    "pages/collect/index",
    "pages/capture/index",
    "pages/measuring/index",
    "pages/upload/index",
    "pages/report/index",
    "pages/report-detail/index",
    "pages/history/index",
    "pages/reshoot/index"
  ],
  window: {
    navigationStyle: "custom"
  },
  tabBar: {
    custom: false,
    list: [
      { pagePath: "pages/home/index", text: "首页" },
      { pagePath: "pages/history/index", text: "记录" }
    ]
  }
});
