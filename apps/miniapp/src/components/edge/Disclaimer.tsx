import { View, Text } from "@tarojs/components";
import { StateScreen, Btn } from "./ui";
import "./Disclaimer.scss";

const CLAUSES = [
  { title: "评分性质", body: "本系统基于用户提供的照片进行光学测量与工艺特征分析，评分结果为辅助参考，不构成正式质量认定或合同依据。" },
  { title: "局限性", body: "照片视角、光线、设备差异均会影响测量精度。部分工艺特征（如壁厚、中空层）在照片中不可见，系统将如实弃权，不作推断。" },
  { title: "最终认定", body: "门窗品质最终认定以实物检测、第三方检测机构报告或厂家质保文件为准。本系统评分不可代替专业鉴定。" },
  { title: "责任限制", body: "因用户提供图片不实或图片质量不足导致的评分偏差，由用户自行承担。本平台不承担因评分结果产生的任何直接或间接损失。" },
  { title: "隐私", body: "上传的照片仅用于本次检测分析，不会用于任何广告或第三方数据商业化。你有权随时删除全部记录与照片。" }
];

/**
 * 使用须知与免责声明（设计稿 Screen_Disclaimer）。
 */
export function Disclaimer({ onAgree }: { onAgree?: () => void }) {
  return (
    <StateScreen
      navTitle="使用须知与免责声明"
      back
      centered={false}
      footer={<Btn variant="ink" onClick={onAgree}>我已了解，开始检测</Btn>}
    >
      <View className="disc__intro">
        <View className="disc__intro-bar" />
        <Text className="disc__intro-text">使用窗鉴前请阅读以下说明，开始检测即视为同意</Text>
      </View>

      {CLAUSES.map((c, i) => (
        <View className="disc__clause" key={c.title}>
          <Text className="disc__clause-title">{`${i + 1}. ${c.title}`}</Text>
          <Text className="disc__clause-body">{c.body}</Text>
        </View>
      ))}

      <View className="disc__ver">
        <Text className="mono disc__ver-text">版本 v1.2 · 生效日期 2026-01-01 · 如有疑问请联系 legal@chuangjian.app</Text>
      </View>
    </StateScreen>
  );
}
