import Taro from "@tarojs/taro";
import { reportApi, historyApi, completionApi } from "@/api/services";

jest.mock("@tarojs/taro");

beforeEach(() => {
  (Taro.request as jest.Mock).mockReset();
});

it("report.get passes detail query", async () => {
  (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 200, data: { report_type: "full" } });
  const report = await reportApi.get("as_1", "full");
  expect((Taro.request as jest.Mock).mock.calls[0][0].url).toContain("/assessments/as_1/report?detail=full");
  expect((report as { report_type: string }).report_type).toBe("full");
});

it("completion.resubmit posts and returns charged=false", async () => {
  (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 202, data: { charged: false, report_version: 2 } });
  const response = await completionApi.resubmit("as_1");
  expect((response as { charged: boolean }).charged).toBe(false);
});

it("history.list adds tier query when provided", async () => {
  (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 200, data: { items: [] } });
  await historyApi.list("良好");
  expect((Taro.request as jest.Mock).mock.calls[0][0].url).toContain("?tier=%E8%89%AF%E5%A5%BD");
});
