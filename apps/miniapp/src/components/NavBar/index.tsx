import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { Svg } from "@/components/Svg";
import { backChevron } from "@/components/icons";

/**
 * 顶部导航栏（设计稿：居中标题 + 可选副标题，左返回箭头，右插槽）。
 *
 * @param light 深色背景上使用时置白。
 * @param onBack 自定义返回行为；缺省调用 Taro.navigateBack。
 */
export function NavBar({
  title,
  sub,
  back,
  right,
  light = false,
  onBack
}: {
  title: string;
  sub?: string;
  back?: boolean;
  right?: React.ReactNode;
  light?: boolean;
  onBack?: () => void;
}) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    void Taro.navigateBack();
  };

  return (
    <View className={`nav-bar ${light ? "nav-bar--light" : ""}`}>
      {back ? (
        <View className="nav-bar__back" onClick={handleBack}>
          <Svg src={backChevron(light ? "#fff" : "#0D1117")} width={11} height={18} />
        </View>
      ) : null}
      <View className="nav-bar__center">
        <Text className="nav-bar__title">{title}</Text>
        {sub ? <Text className="nav-bar__sub">{sub}</Text> : null}
      </View>
      {right ? <View className="nav-bar__right">{right}</View> : null}
    </View>
  );
}
