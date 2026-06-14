import { Image } from "@tarojs/components";
import type { CSSProperties } from "react";

/**
 * 内联 SVG 渲染器。
 *
 * 背景：微信小程序没有原生 `<svg>` 元素，但 `Image` 组件支持 SVG 的
 * data-URI。本组件把设计稿里的「内联 SVG」字符串原样编码为 data-URI 交给
 * `Image` 渲染，从而在小程序里 1:1 保留矢量图标，而非用 CSS 近似重画。
 *
 * 执行步骤：
 * 1. 接收一段完整 SVG 字符串（须自带 xmlns 命名空间）。
 * 2. 用 encodeURIComponent 编码为 `data:image/svg+xml,...`。
 * 3. 交给 Taro `Image`（mode=aspectFit）按给定宽高渲染。
 *
 * ❌ 禁止事项：不要传入不含 xmlns 的 SVG 片段，小程序会渲染失败。
 */
export function Svg({
  src,
  size,
  width,
  height,
  className,
  mode = "aspectFit",
  style
}: {
  /** 完整 SVG 字符串，须含 `xmlns="http://www.w3.org/2000/svg"`。 */
  src: string;
  /** 正方形尺寸快捷写法（px）；与 width/height 二选一。 */
  size?: number;
  width?: number;
  height?: number;
  className?: string;
  /** Image 缩放模式：图标用 aspectFit；铺满证据图等用 aspectFill/scaleToFill。 */
  mode?: "aspectFit" | "aspectFill" | "scaleToFill";
  style?: CSSProperties;
}) {
  const w = width ?? size;
  const h = height ?? size;
  const uri = `data:image/svg+xml,${encodeURIComponent(src)}`;
  return (
    <Image
      src={uri}
      className={className}
      mode={mode}
      style={{
        width: w !== undefined ? `${w}px` : undefined,
        height: h !== undefined ? `${h}px` : undefined,
        display: "block",
        ...style
      }}
    />
  );
}
