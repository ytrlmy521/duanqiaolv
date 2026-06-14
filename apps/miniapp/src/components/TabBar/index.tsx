import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { Svg } from "@/components/Svg";
import { tabHome, tabScan, tabHistory, tabProfile } from "@/components/icons";
import { C } from "@/styles/palette";

type TabKey = "home" | "scan" | "history" | "profile";

/** 各 tab 对应的页面路由。检测取拍摄取景页（设计稿 Screen3）。 */
const TAB_ROUTES: Record<TabKey, string> = {
  home: "/pages/home/index",
  scan: "/pages/capture/index",
  history: "/pages/history/index",
  profile: "/pages/profile/index"
};

/** 各 tab 的 SVG 图标构造器（active, color → svg 字符串）。 */
const TAB_ICONS: Record<TabKey, (col: string, fill: boolean) => string> = {
  home: tabHome,
  scan: tabScan,
  history: tabHistory,
  profile: tabProfile
};

/**
 * 自绘底部 TabBar（设计稿：首页 / 检测 / 记录 三项精密底栏 + 矢量图标）。
 *
 * 因 `app.config` 已取消原生 tabBar，导航由本组件接管：点击非当前项时
 * 用 `Taro.reLaunch` 切换页面（清空页面栈，符合底栏切换语义）。激活项图标
 * 描边取 accent 并以 accentLight 填充，与设计稿一致。
 *
 * @param active 当前高亮项。
 */
export function TabBar({ active = "home" }: { active?: TabKey }) {
  const tabs = [
    { key: "home", label: "首页" },
    { key: "scan", label: "检测" },
    { key: "history", label: "记录" },
    { key: "profile", label: "我的" }
  ] as const;

  const handleTap = (key: TabKey) => {
    if (key === active) {
      return;
    }
    void Taro.reLaunch({ url: TAB_ROUTES[key] });
  };

  return (
    <View className="tab-bar">
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        const color = isActive ? C.accent : C.text3;
        return (
          <View
            key={tab.key}
            className={isActive ? "tab-bar__item tab-bar__item--active" : "tab-bar__item"}
            onClick={() => handleTap(tab.key)}
          >
            <Svg src={TAB_ICONS[tab.key](color, isActive)} width={23} height={23} />
            <Text className="tab-bar__label">{tab.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
