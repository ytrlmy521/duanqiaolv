import { render, screen, waitFor } from "@testing-library/react";
import Upload from "@/pages/upload";
import { uploadApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  assessmentApi: {
    create: jest.fn()
  },
  uploadApi: {
    detectSlot: jest.fn()
  }
}));

it("shows manual-confirm chip when detect is low confidence", async () => {
  (uploadApi.detectSlot as jest.Mock).mockResolvedValue({
    slot: "UNKNOWN",
    confidence: 0.4,
    requires_user_confirmation: true
  });
  render(<Upload initialFiles={["/tmp/a.jpg"]} />);
  await waitFor(() => expect(screen.getByText(/无法识别|手动选择/)).toBeInTheDocument());
});
