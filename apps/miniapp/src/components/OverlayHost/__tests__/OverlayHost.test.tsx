import { render, fireEvent, screen } from "@testing-library/react";
import { useOverlayStore } from "@/store/overlayStore";
import { OverlayHost } from "@/components/OverlayHost";

describe("OverlayHost", () => {
  beforeEach(() => {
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

  // Fix 5: QuotaExhausted upgrade action pushes PurchasePackage onto the stack
  it("QuotaExhausted onUpgrade opens PurchasePackage (stack grows to 2)", () => {
    useOverlayStore.getState().open("QuotaExhausted");
    render(<OverlayHost />);

    // The upgrade button text in QuotaExhausted.tsx is "解锁无限次检测"
    fireEvent.click(screen.getByText("解锁无限次检测"));

    const stack = useOverlayStore.getState().stack;
    expect(stack).toHaveLength(2);
    expect(stack[1].kind).toBe("PurchasePackage");
  });
});
