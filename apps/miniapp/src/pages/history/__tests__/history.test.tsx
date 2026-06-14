import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import History from "@/pages/history";
import { historyApi } from "@/api/services";
import { useOverlayStore } from "@/store/overlayStore";
import Taro from "@tarojs/taro";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  historyApi: {
    stats: jest.fn(),
    list: jest.fn(),
    rename: jest.fn(),
    remove: jest.fn()
  }
}));

const MOCK_ITEM = {
  assessment_id: "as_42",
  label: "客厅推拉主窗",
  tier: "良好",
  score: 79,
  date: "2026-06-10",
  image_count: 6
};

beforeEach(() => {
  jest.clearAllMocks();
  useOverlayStore.setState({ stack: [] });
  (historyApi.stats as jest.Mock).mockResolvedValue({ total: 3, avg_score: 77, pending_reshoot: 1 });
  (historyApi.list as jest.Mock).mockResolvedValue({ items: [MOCK_ITEM] });
  (historyApi.rename as jest.Mock).mockResolvedValue({});
  (historyApi.remove as jest.Mock).mockResolvedValue({});
});

it("filtering by tier reloads list", async () => {
  render(<History />);
  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith(undefined));

  // Click the filter chip specifically (has class history-page__filter)
  const filters = screen.getAllByText("良好");
  const filterChip = filters.find((el) => el.className.includes("history-page__filter"));
  expect(filterChip).toBeTruthy();
  fireEvent.click(filterChip!);
  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith("良好"));
});

it("renders rename and delete buttons on each history card", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());
  expect(screen.getByTestId("more-rename-as_42")).toBeInTheDocument();
  expect(screen.getByTestId("more-delete-as_42")).toBeInTheDocument();
});

it("clicking card body navigates to report page", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());

  fireEvent.click(screen.getByTestId("card-body-as_42"));
  expect(Taro.navigateTo).toHaveBeenCalledWith({
    url: "/pages/report/index?id=as_42"
  });
});

it("clicking action buttons do NOT trigger card navigation", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());

  fireEvent.click(screen.getByTestId("more-rename-as_42"));
  expect(Taro.navigateTo).not.toHaveBeenCalled();

  fireEvent.click(screen.getByTestId("more-delete-as_42"));
  expect(Taro.navigateTo).not.toHaveBeenCalled();
});

it("clicking rename button opens RenameRecord overlay", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());

  fireEvent.click(screen.getByTestId("more-rename-as_42"));

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("RenameRecord");
  });

  const topEntry = useOverlayStore.getState().top();
  expect(topEntry?.props?.current).toBe("客厅推拉主窗");
});

it("clicking delete button opens DeleteConfirm overlay", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());

  fireEvent.click(screen.getByTestId("more-delete-as_42"));

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("DeleteConfirm");
  });
});

it("RenameRecord onSave calls historyApi.rename and refreshes list", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());

  // Capture how many times list was called initially (should be 1)
  const callsBefore = (historyApi.list as jest.Mock).mock.calls.length;

  fireEvent.click(screen.getByTestId("more-rename-as_42"));

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("RenameRecord");
  });

  // Invoke the onSave callback from overlay props
  const onSave = useOverlayStore.getState().top()?.props?.onSave as (name: string) => Promise<void>;
  await act(async () => {
    await onSave("书房东窗");
  });

  await waitFor(() => {
    expect(historyApi.rename).toHaveBeenCalledWith("as_42", "书房东窗");
  });
  // List should be refreshed (called once more than before)
  await waitFor(() => {
    expect((historyApi.list as jest.Mock).mock.calls.length).toBeGreaterThan(callsBefore);
  });
});

it("DeleteConfirm onConfirm calls historyApi.remove then opens DeletePrivacy", async () => {
  render(<History />);
  await waitFor(() => expect(screen.getByText("客厅推拉主窗")).toBeInTheDocument());

  fireEvent.click(screen.getByTestId("more-delete-as_42"));

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("DeleteConfirm");
  });

  const onConfirm = useOverlayStore.getState().top()?.props?.onConfirm as () => Promise<void>;
  await act(async () => {
    await onConfirm();
  });

  await waitFor(() => {
    expect(historyApi.remove).toHaveBeenCalledWith("as_42");
  });
  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("DeletePrivacy");
  });
});
