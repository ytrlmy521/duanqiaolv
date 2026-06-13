import { render, screen, fireEvent } from "@testing-library/react";
import Capture from "@/pages/capture";

it("shutter stays enabled even when quality hint shown", () => {
  render(<Capture initialHint="光线偏暗，靠近窗户可提升清晰度" />);
  expect(screen.getByText(/光线偏暗/)).toBeInTheDocument();
  const shutter = screen.getByTestId("shutter");
  expect(shutter).not.toHaveAttribute("disabled");
  fireEvent.click(shutter);
});
