/**
 * 设计系统颜色常量（TS 侧）。
 *
 * 用途：内联 SVG 字符串与少量内联样式需要十六进制色值，
 * 与 `styles/tokens.scss` 中的 SCSS 变量保持同一真相源（手动对齐）。
 * SCSS 侧仍使用 tokens.scss，本文件仅服务于 TSX/SVG。
 */
export const C = {
  bgPage: "#F2F3F5",
  bgSunk: "#ECEEF1",
  bgCard: "#FFFFFF",
  ink: "#0D1117",
  text1: "#1A1D24",
  text2: "#585F6B",
  text3: "#9AA0AD",
  text4: "#C2C7D0",
  accent: "#1F6FEB",
  accentDark: "#1456C8",
  accentLight: "#EAF1FE",
  border: "#E7E9ED",
  borderStrong: "#D7DAE0",
  divider: "#F1F2F4",
  green: "#1F9D63",
  greenLight: "#E6F4EC",
  amber: "#C77700",
  amberLight: "#FBF1E0",
  red: "#DC3838",
  redLight: "#FCEDEC"
} as const;

/**
 * 等级 → 实心徽底配色（设计稿 tiers）：卓越=石墨、良好=蓝、一般=琥珀、较差=红。
 * 用于历史记录分数方块等需要实心底+白字的场景。
 */
export const TIER_COLORS: Record<string, { bg: string; text: string; sub: string }> = {
  卓越: { bg: "#0D1117", text: "#FFFFFF", sub: "rgba(255,255,255,0.55)" },
  良好: { bg: "#1F6FEB", text: "#FFFFFF", sub: "rgba(255,255,255,0.6)" },
  一般: { bg: "#C77700", text: "#FFFFFF", sub: "rgba(255,255,255,0.6)" },
  较差: { bg: "#DC3838", text: "#FFFFFF", sub: "rgba(255,255,255,0.6)" }
};

/**
 * 分数 → 等级色：绿 ≥80 · 黄 60–79 · 红 <60。
 * 与 `utils/grade.ts` 的语义一致，此处直接返回色值供 SVG/内联样式使用。
 */
export function gradeHex(score: number): string {
  if (score >= 80) return C.green;
  if (score >= 60) return C.amber;
  return C.red;
}
