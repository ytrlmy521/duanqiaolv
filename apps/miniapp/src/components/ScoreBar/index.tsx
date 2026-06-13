import { View } from "@tarojs/components";
import { gradeColor } from "@/utils/grade";

export function ScoreBar({ score, height = 6 }: { score: number; height?: number }) {
  return (
    <View className="score-bar" style={{ height: `${height}px` }}>
      <View
        data-testid="score-fill"
        className={`score-bar__fill score-bar__fill--${gradeColor(score)}`}
        style={{ width: `${score}%` }}
      />
    </View>
  );
}
