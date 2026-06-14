declare function defineAppConfig(config: Record<string, unknown>): Record<string, unknown>;

export default defineAppConfig({
  pages: [
    "pages/home/index",
    "pages/login/index",
    "pages/collect/index",
    "pages/capture/index",
    "pages/measuring/index",
    "pages/upload/index",
    "pages/report/index",
    "pages/report-detail/index",
    "pages/history/index",
    "pages/reshoot/index",
    "pages/dev-catalog/index",
    "pages/profile/index"
  ],
  window: {
    navigationStyle: "custom"
  }
});
