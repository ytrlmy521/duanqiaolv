# apps/miniapp — 窗鉴小程序前端

Taro 3 + React + TypeScript + Zustand + Sass。

## 运行

- `npm install`
- `npm run gen:api`
- `npm test`
- `npm run build:weapp`
- 微信开发者工具导入 `dist/`

## 当前范围

本目录实现 7A 基建与 intake 四屏：
- 首页
- 证据采集
- 拍摄取景
- 测量分析中

请求层默认指向 `http://localhost:4010` 的 Prism Mock。

## 7B 扩展

已补上以下页面与报告流：
- 随手上传
- 检测报告三态：`full` / `partial` / `unauthentic`
- 逐项证据
- 检测记录
- 补全检测
