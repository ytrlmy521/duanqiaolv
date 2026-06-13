import { gradeColor } from "@/utils/grade";

describe("gradeColor", () => {
  it("green >=80, amber 60-79, red <60", () => {
    expect(gradeColor(85)).toBe("green");
    expect(gradeColor(72)).toBe("amber");
    expect(gradeColor(50)).toBe("red");
  });
});
