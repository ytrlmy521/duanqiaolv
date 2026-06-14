import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, LinkBtn } from "./ui";
import { TierBadge } from "@/components/TierBadge";
import { Svg } from "@/components/Svg";
import { migrate, retry } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./DataMigration.scss";

const RECORDS = [
  { label: "客厅推拉主窗", tier: "良好", score: "79" },
  { label: "主卧内开内倒", tier: "一般", score: "61" }
];

/**
 * 登录后数据迁移提示（设计稿 Screen_DataMigration）：游客记录迁移到账号。
 */
export function DataMigration({ onMigrate, onDiscard }: { onMigrate?: () => void; onDiscard?: () => void }) {
  return (
    <Sheet scrimAlpha={0.52}>
      <View className="edge-sheet-pad">
        <View className="migrate__head">
          <View className="migrate__icon">
            <Svg src={migrate(C.green)} width={22} height={22} />
          </View>
          <View>
            <Text className="edge-sheet-title">检测到 2 条游客记录</Text>
            <Text className="edge-sheet-sub">可迁移到你的账号永久保存</Text>
          </View>
        </View>

        {RECORDS.map((r) => (
          <View className="migrate__rec" key={r.label}>
            <View className="migrate__rec-score">
              <Text className="mono migrate__rec-num">{r.score}</Text>
            </View>
            <Text className="migrate__rec-name">{r.label}</Text>
            <TierBadge tier={r.tier} />
          </View>
        ))}

        <View className="migrate__note">
          <Text className="migrate__note-text">迁移后记录将归属你的账号，游客本地数据同步清除</Text>
        </View>

        <View className="migrate__primary">
          <Btn variant="green" icon={<Svg src={retry("#fff")} width={17} height={17} />} onClick={onMigrate}>
            迁移全部记录
          </Btn>
        </View>
        <LinkBtn onClick={onDiscard}>不迁移，舍弃游客记录</LinkBtn>
      </View>
    </Sheet>
  );
}
