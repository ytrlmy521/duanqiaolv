import { useOverlayStore } from "@/store/overlayStore";

describe("overlayStore", () => {
  beforeEach(() => {
    useOverlayStore.setState({ stack: [] });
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

  it("close() on an empty stack leaves stack as [] and does not throw", () => {
    expect(() => useOverlayStore.getState().close()).not.toThrow();
    expect(useOverlayStore.getState().stack).toEqual([]);
  });

  it("open() sets dismissible correctly: false when specified, true by default", () => {
    useOverlayStore.getState().open("LoginSheet", undefined, { dismissible: false });
    expect(useOverlayStore.getState().top()?.dismissible).toBe(false);

    useOverlayStore.setState({ stack: [] });
    useOverlayStore.getState().open("LoginSheet");
    expect(useOverlayStore.getState().top()?.dismissible).toBe(true);
  });

  it("open() stores props on the entry", () => {
    useOverlayStore.getState().open("PurchasePackage", { source: "quota" });
    expect(useOverlayStore.getState().top()?.props).toEqual({ source: "quota" });
  });
});
