export type Grade = "green" | "amber" | "red";

/**
 * 根据分数映射档位颜色。
 *
 * @param score 评测分数
 * @returns 对应的颜色等级
 */
export function gradeColor(score: number): Grade {
  if (score >= 80) {
    return "green";
  }
  if (score >= 60) {
    return "amber";
  }
  return "red";
}
