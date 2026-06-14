import { View, Text } from "@tarojs/components";
import { StateScreen, Btn, LinkBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { clock } from "@/components/edgeIcons";
import { check } from "@/components/icons";
import { C } from "@/styles/palette";
import "./StateResume.scss";

const STEPS = [
  { label: "图片上传完成", time: "14:22:03", done: true, active: false },
  { label: "质检通过", time: "14:22:18", done: true, active: false },
  { label: "测量分析中", time: "14:22:30", done: false, active: true },
  { label: "报告生成", time: "—", done: false, active: false }
];

/**
 * 状态不回退说明（设计稿 Screen_StateResume）：返回中途任务，后台仍在运行。
 */
export function StateResume({ onWait, onLeave }: { onWait?: () => void; onLeave?: () => void }) {
  return (
    <StateScreen navTitle="任务状态" centered={false}>
      <View className="resume__card">
        <View className="resume__head">
          <View className="resume__head-icon">
            <Svg src={clock(C.accent)} width={22} height={22} />
          </View>
          <View>
            <Text className="resume__head-title">分析任务仍在后台运行</Text>
            <Text className="resume__head-sub">你离开后任务未中断</Text>
          </View>
        </View>

        {STEPS.map((s, i) => (
          <View className="resume__step" key={s.label}>
            <View className="resume__rail">
              <View
                className={`resume__node ${s.done ? "resume__node--done" : s.active ? "resume__node--active" : "resume__node--pending"}`}
              >
                {s.done ? <Svg src={check("#fff")} width={10} height={8} /> : null}
                {s.active ? <View className="resume__node-pulse" /> : null}
              </View>
              {i < STEPS.length - 1 ? (
                <View className={s.done ? "resume__line resume__line--done" : "resume__line"} />
              ) : null}
            </View>
            <View className="resume__step-body">
              <Text className={`resume__step-label ${s.done || s.active ? "" : "resume__step-label--pending"}`}>{s.label}</Text>
              <Text className="mono resume__step-time">{s.time}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="resume__note">
        <Text className="resume__note-text">本次分析一旦提交，不会因离开小程序而中断或回退，无需担心中途关闭的问题。</Text>
      </View>

      <Btn variant="accent" onClick={onWait}>继续等待结果</Btn>
      <LinkBtn onClick={onLeave}>离开，完成后通知我</LinkBtn>
    </StateScreen>
  );
}
