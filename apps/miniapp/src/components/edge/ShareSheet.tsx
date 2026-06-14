import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { LinkBtn } from "./ui";
import { TierBadge } from "@/components/TierBadge";
import { Svg } from "@/components/Svg";
import { C } from "@/styles/palette";
import "./ShareSheet.scss";

const SAVE_IMG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="4" stroke="${C.ink}" stroke-width="1.6"/><circle cx="8.5" cy="8.5" r="1.5" fill="${C.ink}"/><path d="M4 17l5-4.5 4 4 3.5-3L20 17" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round" fill="none"/></svg>`;
const SHARE_NODES = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="18" cy="5" r="3" stroke="${C.ink}" stroke-width="1.6"/><circle cx="6" cy="12" r="3" stroke="${C.ink}" stroke-width="1.6"/><circle cx="18" cy="19" r="3" stroke="${C.ink}" stroke-width="1.6"/><path d="M8.7 10.7l6.6-4M8.7 13.3l6.6 4" stroke="${C.ink}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const WX_SQUARE = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="14" rx="3" stroke="${C.ink}" stroke-width="1.6"/><path d="M3 10h18" stroke="${C.ink}" stroke-width="1.6"/><path d="M8 3v4M16 3v4" stroke="${C.ink}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const EXPORT_PDF = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M10 13V3M6.5 6L10 2.5 13.5 6" stroke="${C.ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4" stroke="${C.ink}" stroke-width="1.7" stroke-linecap="round"/></svg>`;

const ACTIONS = [
  { icon: SAVE_IMG, label: "保存报告图" },
  { icon: SHARE_NODES, label: "分享给好友" },
  { icon: WX_SQUARE, label: "发送到微信" },
  { icon: EXPORT_PDF, label: "导出 PDF" }
];

/**
 * 分享导出弹层（设计稿 Screen_ShareSheet）：报告分享四宫格 + 复制链接。
 *
 * @param title 报告标题与评分摘要。
 * @param tier 等级（默认良好）。
 * @param link 分享短链。
 */
export function ShareSheet({
  summary = "客厅推拉主窗 · 综合评分 79",
  tier = "良好",
  link = "https://chuangjian.app/r/JB-20260612-00847",
  onCancel
}: {
  summary?: string;
  tier?: string;
  link?: string;
  onCancel?: () => void;
}) {
  return (
    <Sheet scrimAlpha={0.45}>
      <View className="edge-sheet-pad">
        <View className="share__head">
          <Text className="share__title">分享检测报告</Text>
          <View className="share__sub">
            <Text className="share__sub-text">{summary}</Text>
            <TierBadge tier={tier} />
          </View>
        </View>

        <View className="share__grid">
          {ACTIONS.map((a) => (
            <View className="share__action" key={a.label}>
              <View className="share__action-icon">
                <Svg src={a.icon} width={24} height={24} />
              </View>
              <Text className="share__action-label">{a.label}</Text>
            </View>
          ))}
        </View>

        <View className="share__copy">
          <Text className="mono share__copy-url">{link}</Text>
          <View className="share__copy-btn">
            <Text className="mono share__copy-btn-text">复制</Text>
          </View>
        </View>

        <View className="share__cancel">
          <LinkBtn onClick={onCancel}>取消</LinkBtn>
        </View>
      </View>
    </Sheet>
  );
}
