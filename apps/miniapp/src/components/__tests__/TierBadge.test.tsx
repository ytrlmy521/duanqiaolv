import { render, screen } from "@testing-library/react";
import { TierBadge } from "@/components/TierBadge";

it("TierBadge renders tier text", () => {
  render(<TierBadge tier="良好" />);
  expect(screen.getByText("良好")).toBeInTheDocument();
});
