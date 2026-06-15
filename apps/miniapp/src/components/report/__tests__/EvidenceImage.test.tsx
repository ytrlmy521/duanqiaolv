import { fireEvent, render, screen } from "@testing-library/react";
import { EvidenceImage } from "@/components/report/EvidenceImage";
import { useOverlayStore } from "@/store/overlayStore";

it("renders bbox overlay from evidence box", () => {
  render(<EvidenceImage imageLabel="CORNER" box={{ bbox: [55, 26, 96, 92], note: "胶线偏粗" }} />);
  const overlay = screen.getByTestId("evidence-box");
  expect(overlay.style.left).toContain("55");
  expect(screen.getByText("胶线偏粗")).toBeInTheDocument();
});

it("opens EvidenceLoadFail when the evidence image fails to load", () => {
  useOverlayStore.setState({ stack: [] });
  const { container } = render(
    <EvidenceImage imageLabel="CORNER" box={{ bbox: [55, 26, 96, 92], note: "胶线偏粗" }} />
  );

  const image = container.querySelector("img");
  expect(image).toBeTruthy();
  fireEvent.error(image as Element);

  expect(useOverlayStore.getState().top()?.kind).toBe("EvidenceLoadFail");
});
