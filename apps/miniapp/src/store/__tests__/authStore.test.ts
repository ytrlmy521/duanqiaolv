import { useAuthStore } from "@/store/authStore";

describe("authStore", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      subjectType: null,
      isLoggedIn: false,
      freeRemaining: 0,
      paidBalance: 0
    });
  });

  it("setSession stores token and subject_type", () => {
    useAuthStore.getState().setSession({ accessToken: "at", subjectType: "device" });
    expect(useAuthStore.getState().accessToken).toBe("at");
    expect(useAuthStore.getState().isLoggedIn).toBe(false);
  });

  it("isLoggedIn true when subjectType=user", () => {
    useAuthStore.getState().setSession({ accessToken: "at", subjectType: "user" });
    expect(useAuthStore.getState().isLoggedIn).toBe(true);
  });
});
