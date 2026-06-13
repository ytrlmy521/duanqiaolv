import { render, screen, waitFor } from "@testing-library/react";
import Reshoot from "@/pages/reshoot";
import { completionApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  completionApi: {
    missingSlots: jest.fn(),
    resubmit: jest.fn()
  }
}));

it("lists missing slots and unlockable dimensions", async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ["SECTION"],
    unlock_dimensions: ["型材壁厚", "隔热条材质"],
    required_for_overall: []
  });
  render(<Reshoot />);
  await waitFor(() => expect(screen.getByText("型材壁厚")).toBeInTheDocument());
});
