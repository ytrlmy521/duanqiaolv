/**
 * 边缘态/弹层专用图标库（内联 SVG 字符串）。
 *
 * 与 `icons.ts` 同源、同风格，单独成文件避免主图标库过大。
 * 每个导出均 1:1 复刻 `wj-screens-c/d/e.jsx` 的矢量路径。
 */
import { C } from "@/styles/palette";

/** 微信 logo（登录弹层主按钮）。 */
export const wechat = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
  <path d="M9.5 8.5C9.5 11.5 7 14 4 14c-.7 0-1.36-.12-1.97-.35C3.1 15.9 5.83 17.5 9 17.5c.64 0 1.27-.07 1.87-.2l2.63 1.2-.65-2.1C14.44 15.5 16 13.4 16 11c0-3.31-2.91-6-6.5-6-.17 0-.34 0-.5.01" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="7" cy="11" r="1" fill="${col}"/>
  <circle cx="11" cy="11" r="1" fill="${col}"/>
  <path d="M15.5 5.5c3.04.9 5 3.24 5 5.96 0 1.86-1 3.5-2.58 4.6l-.5 1.8-2.1-1.04c-.43.1-.87.16-1.32.16-.36 0-.71-.03-1.05-.09" stroke="${col}" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

/** 五角星描边（配额/购买的「解锁/划算」）。 */
export const star = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 18 18" fill="none">
  <path d="M9 2l1.8 5h5.2l-4.2 3 1.6 5L9 12.4 4.6 15l1.6-5L2 7h5.2L9 2z" stroke="${col}" stroke-width="1.5" fill="none" stroke-linejoin="round"/>
</svg>`;

/** 重试（旋转双箭头）。 */
export const retry = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 18 18" fill="none">
  <path d="M3 9a8 8 0 0114-4M15 13a8 8 0 01-14 4" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M17 2v3.5h-3.5M1 16v-3.5h3.5" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 实心圆 + 勾（通过）。 */
export const circleCheck = (col: string = C.green): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16" fill="none">
  <circle cx="8" cy="8" r="7" fill="${col}"/>
  <path d="M4.5 8l2.5 2.5 4.5-5" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 实心圆 + 叉（未通过）。 */
export const circleX = (col: string = C.red): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16" fill="none">
  <circle cx="8" cy="8" r="7" fill="${col}"/>
  <path d="M5 5l6 6M11 5l-6 6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

/** 大号圆框叉（质检打回 / L2 硬打回主图）。 */
export const bigBan = (col: string = C.red, size: number = 30): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 34 34" fill="none">
  <circle cx="17" cy="17" r="14" stroke="${col}" stroke-width="2"/>
  <path d="M10 10l14 14M24 10L10 24" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

/** 感叹号圆（评测失败）。 */
export const errorCircle = (ring: string = C.borderStrong, mark: string = C.red): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 36 36" fill="none">
  <circle cx="18" cy="18" r="15" stroke="${ring}" stroke-width="2"/>
  <path d="M18 10v9" stroke="${mark}" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="18" cy="23.5" r="1.5" fill="${mark}"/>
</svg>`;

/** 闹钟/超时。 */
export const clockAlarm = (col: string = C.amber): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 38 38" fill="none">
  <circle cx="19" cy="19" r="15" stroke="${col}" stroke-width="2"/>
  <path d="M19 9v10l5 5" stroke="${col}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M15 4h8M19 2v3" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

/** 时钟（限流/状态恢复）。 */
export const clock = (col: string = C.accent): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="12" r="9" stroke="${col}" stroke-width="1.7"/>
  <path d="M12 7v5l3 2" stroke="${col}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 铃铛（通知我）。 */
export const bellSolid = (col: string = "#fff"): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 18 18" fill="none">
  <path d="M9 2a6 6 0 00-6 6v3l-2 3h16l-2-3V8a6 6 0 00-6-6z" stroke="${col}" stroke-width="1.5" fill="none" stroke-linejoin="round"/>
  <path d="M7.5 15.5a1.5 1.5 0 003 0" stroke="${col}" stroke-width="1.5"/>
</svg>`;

/** 用户头像（游客模式）。 */
export const userCircle = (col: string = C.amber): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="8" r="4" stroke="${col}" stroke-width="1.7"/>
  <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="${col}" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

/** 迁移（环形双箭头）。 */
export const migrate = (col: string = C.green): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
  <path d="M20 12a8 8 0 01-8 8M4 12a8 8 0 018-8" stroke="${col}" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M20 5v4h-4M4 19v-4h4" stroke="${col}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 大号成功对勾（支付成功 / 隐私清理）。 */
export const bigCheck = (col: string = C.green, size: number = 38): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
  <circle cx="20" cy="20" r="16" fill="${col}"/>
  <path d="M12 20l5.5 5.5 10.5-11" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 重新加载小图（证据加载失败）。 */
export const reloadSmall = (col: string = C.accent): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 14 14" fill="none">
  <path d="M2 7a5 5 0 0110 0M12 4v3h-3" stroke="${col}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** 垃圾桶（删除）。 */
export const trash = (col: string = C.red): string => `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="none">
  <path d="M4 6h12M8 6V4h4v2M9 10v5M11 10v5M5 6l1 11h8l1-11" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
