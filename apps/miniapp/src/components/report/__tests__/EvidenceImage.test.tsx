import { render, screen } from "@testing-library/react";
import { EvidenceImage } from "@/components/report/EvidenceImage";

it("renders bbox overlay from evidence box", () => {
  render(<EvidenceImage imageLabel="CORNER" box={{ bbox: [55, 26, 96, 92], note: "胶线偏粗" }} />);
  const overlay = screen.getByTestId("evidence-box");
  expect(overlay.style.left).toContain("55");
  expect(screen.getByText("胶线偏粗")).toBeInTheDocument();
});
