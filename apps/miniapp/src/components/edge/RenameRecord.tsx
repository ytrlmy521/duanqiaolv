import { useState } from "react";
import { View, Text, Input } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, LinkBtn } from "./ui";
import "./RenameRecord.scss";

const SUGGESTIONS = ["客厅主窗", "卧室北窗", "阳台推拉", "书房东窗"];
const MAX = 20;

/**
 * 重命名记录（设计稿 Screen_RenameRecord）：输入框 + 字数 + 候选名 + 保存。
 *
 * @param current 当前名称。
 */
export function RenameRecord({ current = "客厅推拉主窗", onSave, onCancel }: { current?: string; onSave?: (name: string) => void; onCancel?: () => void }) {
  const [value, setValue] = useState(current);

  return (
    <Sheet scrimAlpha={0.46}>
      <View className="edge-sheet-pad">
        <Text className="rename__title">重命名记录</Text>
        <Text className="rename__sub">{`当前名称：${current}`}</Text>

        <View className="rename__field">
          <Input
            className="rename__input"
            value={value}
            maxlength={MAX}
            onInput={(e) => setValue((e.detail as { value: string }).value)}
          />
          <Text className="mono rename__count">{`${[...value].length}/${MAX}`}</Text>
        </View>

        <View className="rename__chips">
          {SUGGESTIONS.map((t) => (
            <Text className="rename__chip" key={t} onClick={() => setValue(t)}>{t}</Text>
          ))}
        </View>

        <View className="rename__primary">
          <Btn variant="accent" onClick={() => onSave?.(value)}>保存</Btn>
        </View>
        <LinkBtn onClick={onCancel}>取消</LinkBtn>
      </View>
    </Sheet>
  );
}
