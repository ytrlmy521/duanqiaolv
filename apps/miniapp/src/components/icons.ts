/**
 * 设计稿图标库（内联 SVG 字符串）。
 *
 * 每个导出项是一段完整 SVG（含 xmlns），交给 `<Svg src={...} />` 渲染。
 * 颜色按设计稿可参数化，默认值取自设计稿原值。所有图标 1:1 复刻
 * `untitled/project/wj-*.jsx` 中的矢量路径，保证小程序端与设计稿一致。
 */
import { C } from "@/styles/palette";

/** 导航返回箭头。 */
export const backChevron = (col: string = C.ink): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="11" height="18" viewBox="0 0 11 18" fill="none">
  <path d="M9 2L2 9l7 7" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 右向小箭头（chevron），列表项尾。 */
export const chevronRight = (col: string = C.text4): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="7" height="12" viewBox="0 0 7 12" fill="none">
  <path d="M1 1l5 5-5 5" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 首页右上角「精密仪表」齿轮图标。 */
export const gauge = (col: string = C.ink): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="none">
  <circle cx="10" cy="10" r="3" stroke="${col}" stroke-width="1.6"/>
  <path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M16 4l-1.4 1.4M5.4 14.6L4 16" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

/** 相机图标（主 CTA，默认白）。 */
export const camera = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 20 20" fill="none">
  <path d="M4 7a2 2 0 012-2h1l1-1.5h4L16 5h1a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" stroke="${col}" stroke-width="1.6" fill="none" stroke-linejoin="round"/>
  <circle cx="11.5" cy="10.5" r="2.6" stroke="${col}" stroke-width="1.6"/>
</svg>`;

/** 相册图标（次 CTA，默认墨色）。 */
export const album = (col: string = C.ink): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="none">
  <rect x="2.5" y="2.5" width="15" height="15" rx="2.5" stroke="${col}" stroke-width="1.6"/>
  <circle cx="7" cy="7" r="1.6" fill="${col}"/>
  <path d="M3 14l4-3.5 3.5 3 3-2.5L17.5 14" stroke="${col}" stroke-width="1.6" stroke-linejoin="round" fill="none"/>
</svg>`;

/** 分享 / 导出图标（报告导航右上）。 */
export const share = (col: string = C.ink): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">
  <path d="M10 13V3M6.5 6L10 2.5 13.5 6" stroke="${col}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M4 11v5a1 1 0 001 1h10a1 1 0 001-1v-5" stroke="${col}" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

/** 加号（采集空位）。 */
export const plus = (col: string = C.text2): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none">
  <path d="M9 3.5v11M3.5 9h11" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

/** 对勾（白，用于绿色圆底）。 */
export const check = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="12" height="9" viewBox="0 0 12 9" fill="none">
  <path d="M1 4.5l3 3 7-7" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 警示三角（弃权卡，默认琥珀）。 */
export const warning = (col: string = C.amber): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">
  <path d="M10 2L1 17h18L10 2z" stroke="${col}" stroke-width="1.7" fill="none" stroke-linejoin="round"/>
  <path d="M10 8v4" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="10" cy="14.3" r="1" fill="${col}"/>
</svg>`;

/** 小相机（弃权卡 CTA，默认白）。 */
export const cameraSmall = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 18 18" fill="none">
  <path d="M4 6a1.5 1.5 0 011.5-1.5h1L7.5 3h3l1 1.5h1A1.5 1.5 0 0115 6v6.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 013 12.5V6z" stroke="${col}" stroke-width="1.5" fill="none" stroke-linejoin="round"/>
  <circle cx="9" cy="9" r="2.2" stroke="${col}" stroke-width="1.5"/>
</svg>`;

/** 窗形图标（缩略图占位 / 列表图标）。 */
export const winGlyph = (col: string = C.text3, sw: number = 1.5): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28" fill="none">
  <rect x="3" y="3" width="22" height="22" rx="2" stroke="${col}" stroke-width="${sw}"/>
  <line x1="14" y1="3" x2="14" y2="25" stroke="${col}" stroke-width="${sw}"/>
  <line x1="3" y1="14" x2="25" y2="14" stroke="${col}" stroke-width="${sw}"/>
</svg>`;

/** 首页石墨 Hero 背景刻度网格 + 窗形纹理（装饰）。 */
export const heroGrid = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150" fill="none">
  ${[...Array(8)].map((_, i) => `<line x1="0" y1="${i * 20 + 10}" x2="150" y2="${i * 20 + 10}" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>`).join("")}
  ${[...Array(8)].map((_, i) => `<line x1="${i * 20 + 10}" y1="0" x2="${i * 20 + 10}" y2="150" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>`).join("")}
  <rect x="92" y="44" width="44" height="58" rx="2" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <line x1="114" y1="44" x2="114" y2="102" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <line x1="92" y1="73" x2="136" y2="73" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
</svg>`;

/** 环形进度（采集进度摘要，深色卡上使用）。 */
export const ring = (done: number, total: number, accent: string = C.accent): string => {
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - (total > 0 ? done / total : 0));
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44" fill="none">
  <g transform="rotate(-90 22 22)">
    <circle cx="22" cy="22" r="${r}" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="4"/>
    <circle cx="22" cy="22" r="${r}" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/>
  </g>
</svg>`;
};

/** 关闭叉号（拍摄页顶栏 / 上传项移除）。 */
export const closeX = (col: string = "#fff", sw: number = 1.8): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
  <path d="M19 5L5 19M5 5l14 14" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>
</svg>`;

/** 提示铃铛（拍摄页右上，质量提醒）。 */
export const bell = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22" fill="none">
  <path d="M11 2a5 5 0 00-5 5v3l-2 3h14l-2-3V7a5 5 0 00-5-5z" stroke="${col}" stroke-width="1.6" fill="none" stroke-linejoin="round"/>
  <path d="M9.5 16.5a1.5 1.5 0 003 0" stroke="${col}" stroke-width="1.6"/>
</svg>`;

/** 翻转摄像头（拍摄页右下控制）。 */
export const flipCamera = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22" fill="none">
  <path d="M3 9a8 8 0 0114-4M19 13a8 8 0 01-14 4" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M17 2v3.5h-3.5M5 20v-3.5h3.5" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 取景对齐框（拍摄页：四角 azure L 形角标）。 */
export const viewfinderFrame = (col: string = C.accent): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="220" height="240" viewBox="0 0 220 240" fill="none">
  <path d="M14 2H2V14" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M206 2H218V14" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M14 238H2V226" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M206 238H218V226" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 取景器内的虚隐窗形（拍摄页中央引导）。 */
export const faintWindow = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200" fill="none">
  <path d="M40 40 L160 40 L160 160" stroke="rgba(255,255,255,0.14)" stroke-width="10"/>
  <path d="M55 55 L145 55 L145 145" stroke="rgba(255,255,255,0.07)" stroke-width="3"/>
</svg>`;

/** 测量页：精密窗形测量图（含一处高亮测量点）。 */
export const scanWindow = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150" fill="none">
  <rect x="28" y="20" width="94" height="110" rx="4" stroke="${C.borderStrong}" stroke-width="2"/>
  <line x1="75" y1="20" x2="75" y2="130" stroke="${C.borderStrong}" stroke-width="2"/>
  <line x1="28" y1="75" x2="122" y2="75" stroke="${C.borderStrong}" stroke-width="2"/>
  <circle cx="46" cy="68" r="5" stroke="${C.text3}" stroke-width="1.6"/>
  <rect x="103" y="20" width="19" height="22" fill="${C.accent}" opacity="0.12"/>
  <path d="M122 20 L122 42 L103 42" stroke="${C.accent}" stroke-width="2.5" fill="none"/>
</svg>`;

/** 搜索放大镜（历史页导航右上）。 */
export const search = (col: string = C.ink): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 20 20" fill="none">
  <circle cx="9" cy="9" r="6.5" stroke="${col}" stroke-width="1.7"/>
  <path d="M14 14l3.5 3.5" stroke="${col}" stroke-width="1.9" stroke-linecap="round"/>
</svg>`;

/** 锁（局部报告 / 待解锁维度）。 */
export const lock = (col: string = C.text3, sw: number = 1.8): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
  <rect x="5" y="11" width="14" height="10" rx="2" stroke="${col}" stroke-width="${sw}"/>
  <path d="M8 11V7a4 4 0 018 0v4" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>
</svg>`;

/** 解锁徽标内的小相机锁形（补全页激励头图标）。 */
export const unlockBox = (col: string = C.accent): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none">
  <path d="M13 7H5V14h8V7z" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M6.5 7V5a2.5 2.5 0 015 0v2" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

/** 信息圆圈（上传页说明 banner）。 */
export const infoCircle = (col: string = C.accent): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="none">
  <circle cx="10" cy="10" r="8" stroke="${col}" stroke-width="1.7"/>
  <path d="M10 6v4" stroke="${col}" stroke-width="2" stroke-linecap="round"/>
  <circle cx="10" cy="13.5" r="1" fill="${col}"/>
</svg>`;

/** 上传箭头（上传页拖放区）。 */
export const uploadArrow = (col: string = C.text2): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 22 22" fill="none">
  <path d="M11 14V4M7 7l4-4 4 4" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M4 16v1a2 2 0 002 2h10a2 2 0 002-2v-1" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

/** 底栏图标 · 首页（房屋），active 时填充 accentLight。 */
export const tabHome = (col: string, fill: boolean): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none">
  <path d="M3.5 10L12 3.5l8.5 6.5V20a1 1 0 01-1 1h-5v-6h-5v6h-5a1 1 0 01-1-1V10z" stroke="${col}" stroke-width="1.7" fill="${fill ? C.accentLight : "none"}" stroke-linejoin="round"/>
</svg>`;

/** 底栏图标 · 检测（取景括号 + 中心圆）。 */
export const tabScan = (col: string, fill: boolean): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none">
  <path d="M3 8V5a2 2 0 012-2h3M16 3h3a2 2 0 012 2v3M21 16v3a2 2 0 01-2 2h-3M8 21H5a2 2 0 01-2-2v-3" stroke="${col}" stroke-width="1.7" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="3.2" fill="${fill ? C.accentLight : "none"}" stroke="${col}" stroke-width="1.7"/>
</svg>`;

/** 底栏图标 · 记录（时钟）。 */
export const tabHistory = (col: string, fill: boolean): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="12" r="8.5" stroke="${col}" stroke-width="1.7" fill="${fill ? C.accentLight : "none"}"/>
  <path d="M12 7.5V12l3 2" stroke="${col}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 底栏图标 · 我的（人物轮廓 + 肩线）。 */
export const tabProfile = (col: string, fill: boolean): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="8" r="3.5" stroke="${col}" stroke-width="1.7" fill="${fill ? C.accentLight : "none"}"/>
  <path d="M4.5 20c0-4.14 3.36-7.5 7.5-7.5s7.5 3.36 7.5 7.5" stroke="${col}" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

/** 证据图底（设计稿：灰底窗形线稿，充当受检照片占位）。 */
export const evidencePhoto = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="311" height="168" viewBox="0 0 311 168" fill="none" preserveAspectRatio="xMidYMid slice">
  <rect width="311" height="168" fill="#C8CDD6"/>
  <rect x="40" y="18" width="231" height="132" rx="3" fill="#C8CDD6" stroke="#AEB5C2" stroke-width="1.5"/>
  <line x1="155" y1="18" x2="155" y2="150" stroke="#AEB5C2" stroke-width="1.5"/>
  <line x1="40" y1="84" x2="271" y2="84" stroke="#AEB5C2" stroke-width="1.5"/>
</svg>`;

/** 证据图右上角放大镜（设计稿：放大的拼角细节 + 红色虚线测量）。 */
export const magnifierDetail = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="70" height="70" viewBox="0 0 70 70" fill="none">
  <rect width="70" height="70" fill="#C2C8D2"/>
  <path d="M10 50 L50 10 L60 20" stroke="#9098A6" stroke-width="7" fill="none"/>
  <path d="M14 48 L48 14" stroke="${C.red}" stroke-width="3" stroke-dasharray="4 3"/>
</svg>`;

/** 卡尺刻度尺（signature 精密母题）。 */
export const tickRule = (width: number = 60, col: string = C.border): string => {
  const ticks: number[] = [];
  for (let i = 0; i <= width; i += 6) ticks.push(i);
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="8" viewBox="0 0 ${width} 8" fill="none">
  <line x1="0" y1="7" x2="${width}" y2="7" stroke="${col}" stroke-width="1"/>
  ${ticks.map((x, i) => `<line x1="${x}" y1="${i % 3 === 0 ? 1 : 4}" x2="${x}" y2="7" stroke="${col}" stroke-width="1"/>`).join("")}
</svg>`;
};
