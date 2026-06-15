import { render, fireEvent, screen } from "@testing-library/react";
import Taro from "@tarojs/taro";
import { useOverlayStore } from "@/store/overlayStore";
import { OverlayHost } from "@/components/OverlayHost";
import { openPurchaseFlow } from "@/services/billingFlow";

jest.mock("@/services/billingFlow", () => ({
  openPurchaseFlow: jest.fn()
}));

describe("OverlayHost", () => {
  beforeEach(() => {
    (Taro as unknown as { getSystemInfoSync: jest.Mock }).getSystemInfoSync = jest.fn(
      () => ({ statusBarHeight: 44 })
    );
    useOverlayStore.setState({ stack: [] });
  });

  it("closes via the component's own button", () => {
    useOverlayStore.getState().open("Disclaimer");
    render(<OverlayHost />);
    expect(screen.getByText("我已了解，开始检测")).toBeTruthy();
    fireEvent.click(screen.getByText("我已了解，开始检测"));
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });

  it("closes a no-exit overlay via the floating close affordance", () => {
    useOverlayStore.getState().open("PurchasePackage");
    render(<OverlayHost />);
    fireEvent.click(screen.getByTestId("overlay-close"));
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });

  it("hides the floating close when dismissible is false", () => {
    useOverlayStore.getState().open("NewVersionAlert", {}, { dismissible: false });
    render(<OverlayHost />);
    expect(screen.queryByTestId("overlay-close")).toBeNull();
  });

  it("QuotaExhausted onUpgrade enters shared purchase flow", () => {
    useOverlayStore.getState().open("QuotaExhausted");
    render(<OverlayHost />);

    fireEvent.click(screen.getByText("解锁无限次检测"));

    expect(openPurchaseFlow).toHaveBeenCalledTimes(1);
  });
});
