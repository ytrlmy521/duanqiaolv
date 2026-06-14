import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi } from "@/api/services";
import { StatusBar } from "@/components/StatusBar";
import { TabBar } from "@/components/TabBar";
import { TierBadge } from "@/components/TierBadge";
import { MetaLabel } from "@/components/MetaLabel";
import { WinGlyph } from "@/components/WinGlyph";
import { Svg } from "@/components/Svg";
import { gauge, camera, album, chevronRight, heroGrid, tickRule } from "@/components/icons";
import { useAssessmentStore } from "@/store/assessmentStore";
import { C, gradeHex } from "@/styles/palette";
import "./index.scss";

const RECENT = [
  { label: "客厅推拉主窗", tier: "良好", score: 79, date: "06-10", imgs: 6 },
  { label: "主卧内开内倒", tier: "一般", score: 61, date: "05-28", imgs: 4 }
];

const DIMENSIONS = ["型材", "拼角", "喷涂", "五金", "密封", "排水", "壁厚", "隔热", "比例"];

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

  const openHistory = () => {
    Taro.reLaunch({ url: "/pages/history/index" });
  };

  return (
    <View className="home">
      <StatusBar />

      <View className="home__brand">
        <View className="home__brand-copy">
          <View className="home__brand-line">
            <Text className="home__title">窗鉴</Text>
            <Text className="mono home__brand-meta">FENESTRA</Text>
          </View>
          <Text className="home__subtitle">系统窗品质 · 精密量化检测</Text>
        </View>
        <View className="home__brand-action">
          <Svg src={gauge(C.ink)} width={18} height={18} />
        </View>
      </View>

      <View className="home__hero">
        <Svg src={heroGrid()} width={150} height={150} className="home__hero-grid" />
        <View className="home__hero-body">
          <MetaLabel tick light>
            9 维度 · 毫米级测量
          </MetaLabel>
          <Text className="home__hero-title">一拍辨好窗，工艺逐项量化</Text>
          <Text className="home__hero-desc">拍摄或上传门窗照片，从拼角到密封逐项给出可追溯的客观评分</Text>
        </View>
      </View>

      <View className="home__actions">
        <View className="home__cta home__cta--primary" onClick={() => void startFull()}>
          <Svg src={camera("#fff")} width={19} height={19} />
          <Text>拍照检测</Text>
        </View>
        <View className="home__cta home__cta--secondary" onClick={startUpload}>
          <Svg src={album(C.ink)} width={18} height={18} />
          <Text>相册上传</Text>
        </View>
      </View>

      <View className="home__recent">
        <View className="home__section-head">
          <MetaLabel>最近检测</MetaLabel>
          <View className="home__section-link" onClick={openHistory}>
            <Text className="home__section-link-text">全部记录</Text>
            <Svg src={chevronRight(C.accent)} width={6} height={11} />
          </View>
        </View>

        {RECENT.map((item) => (
          <View className="home__recent-item" key={item.label}>
            <View className="home__recent-glyph">
              <WinGlyph />
            </View>
            <View className="home__recent-body">
              <View className="home__recent-top">
                <Text className="home__recent-name">{item.label}</Text>
                <TierBadge tier={item.tier} />
              </View>
              <View className="home__recent-meta">
                <Text className="mono home__recent-score" style={{ color: gradeHex(item.score) }}>
                  {item.score}
                  <Text className="home__recent-unit">{" 分"}</Text>
                </Text>
                <View className="home__recent-dot" />
                <Text className="mono home__recent-sub">{`${item.imgs} 图 · ${item.date}`}</Text>
              </View>
            </View>
            <Svg src={chevronRight(C.text4)} width={6} height={11} />
          </View>
        ))}

        <View className="home__coverage">
          <View className="home__coverage-head">
            <Text className="home__coverage-title">检测覆盖 9 项工艺维度</Text>
            <Svg src={tickRule(54, C.border)} width={54} height={8} />
          </View>
          <View className="home__coverage-tags">
            {DIMENSIONS.map((item) => (
              <Text className="mono home__coverage-tag" key={item}>
                {item}
              </Text>
            ))}
          </View>
        </View>
      </View>

      <View
        className="home__dev-entry"
        onClick={() => Taro.navigateTo({ url: "/pages/dev-catalog/index" })}
      >
        <Text className="mono home__dev-entry-text">DEV · 边缘态预览目录 →</Text>
      </View>

      <TabBar active="home" />
    </View>
  );
}
