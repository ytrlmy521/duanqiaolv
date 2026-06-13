import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi } from "@/api/services";
import { TabBar } from "@/components/TabBar";
import { TierBadge } from "@/components/TierBadge";
import { WinGlyph } from "@/components/WinGlyph";
import { useAssessmentStore } from "@/store/assessmentStore";
import "./index.scss";

export default function Home() {
  const setAssessment = useAssessmentStore((state) => state.setAssessment);

  const startFull = async () => {
    const created = await assessmentApi.create("full", undefined);
    setAssessment(created.assessment_id);
    Taro.navigateTo({ url: "/pages/collect/index" });
  };

  const startUpload = () => {
    Taro.navigateTo({ url: "/pages/upload/index" });
  };

  return (
    <View className="home">
      <View className="home__brand">
        <Text className="home__title">窗鉴</Text>
        <Text className="home__subtitle">系统窗品质 · 精密量化检测</Text>
      </View>
      <View className="home__hero">
        <Text className="home__hero-tag">9 维度 · 毫米级测量</Text>
        <Text className="home__hero-title">一拍辨好窗，工艺逐项量化</Text>
        <Text className="home__hero-desc">拍摄或上传门窗照片，从拼角到密封逐项给出可追溯的客观评分</Text>
      </View>
      <View className="home__actions">
        <View className="home__cta home__cta--primary" onClick={() => void startFull()}>
          <Text>拍照检测</Text>
        </View>
        <View className="home__cta home__cta--secondary" onClick={startUpload}>
          <Text>相册上传</Text>
        </View>
      </View>
      <View className="home__recent">
        <Text className="home__section-title">最近检测</Text>
        <View className="home__recent-item">
          <WinGlyph />
          <View className="home__recent-body">
            <View className="home__recent-top">
              <Text>客厅推拉主窗</Text>
              <TierBadge tier="良好" />
            </View>
            <Text>79 分 · 6 图 · 06-10</Text>
          </View>
        </View>
      </View>
      <TabBar active="home" />
    </View>
  );
}
