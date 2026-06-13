import { render, screen } from "@testing-library/react";
import { ReportPartial } from "@/components/report/ReportPartial";

it("shows locked total and evaluated dimensions", () => {
  render(
    <ReportPartial
      assessmentId="as_1"
      report={{
        report_type: "partial",
        dimensions: [{ label: "型材壁厚", status: "scored", score_range: { median: 78 } }],
        completeness: { missing_slots: ["OVERALL", "CORNER", "HARDWARE"] }
      }}
    />
  );
  expect(screen.getByText(/综合评分待解锁/)).toBeInTheDocument();
  expect(screen.getByText("型材壁厚")).toBeInTheDocument();
});
