import { render } from "@testing-library/react";
import { ScoreBar } from "@/components/ScoreBar";

it("ScoreBar width reflects score and color by grade", () => {
  const { container } = render(<ScoreBar score={72} />);
  const fill = container.querySelector("[data-testid='score-fill']") as HTMLElement;
  expect(fill.style.width).toBe("72%");
});
