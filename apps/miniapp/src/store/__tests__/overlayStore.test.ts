import { useOverlayStore } from "@/store/overlayStore";

describe("overlayStore", () => {
  beforeEach(() => {
    useOverlayStore.getState().closeAll();
  });

  it("opens and closes overlays as a stack", () => {
    useOverlayStore.getState().open("LoginSheet");
    useOverlayStore.getState().open("PurchasePackage", { source: "quota" });
    expect(useOverlayStore.getState().stack).toHaveLength(2);
    expect(useOverlayStore.getState().top()?.kind).toBe("PurchasePackage");
    useOverlayStore.getState().close();
    expect(useOverlayStore.getState().top()?.kind).toBe("LoginSheet");
  });

  it("clears all overlays", () => {
    useOverlayStore.getState().open("LoginSheet");
    useOverlayStore.getState().closeAll();
    expect(useOverlayStore.getState().stack).toEqual([]);
  });
});
