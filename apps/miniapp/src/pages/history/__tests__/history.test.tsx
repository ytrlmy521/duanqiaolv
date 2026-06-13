import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import History from "@/pages/history";
import { historyApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  historyApi: {
    stats: jest.fn(),
    list: jest.fn()
  }
}));

it("filtering by tier reloads list", async () => {
  (historyApi.stats as jest.Mock).mockResolvedValue({ total: 3, avg_score: 77, pending_reshoot: 1 });
  (historyApi.list as jest.Mock).mockResolvedValue({ items: [] });
  render(<History />);
  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith(undefined));
  fireEvent.click(screen.getByText("良好"));
  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith("良好"));
});
