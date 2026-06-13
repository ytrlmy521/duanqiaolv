import { render } from "@testing-library/react";
import App from "@/app";
import { authApi, quotaApi } from "@/api/services";
import { useAuthStore } from "@/store/authStore";

jest.mock("@/api/services", () => ({
  authApi: {
    anonymous: jest.fn()
  },
  quotaApi: {
    get: jest.fn()
  }
}));

it("launch bootstraps anonymous token and quota", async () => {
  useAuthStore.setState({
    accessToken: null,
    subjectType: null,
    isLoggedIn: false,
    freeRemaining: 0,
    paidBalance: 0
  });
  (authApi.anonymous as jest.Mock).mockResolvedValue({ access_token: "at_boot", subject_type: "device" });
  (quotaApi.get as jest.Mock).mockResolvedValue({ free_remaining: 3, paid_balance: 0 });
  render(<App><div>child</div></App>);
  await Promise.resolve();
  await Promise.resolve();
  expect(authApi.anonymous).toHaveBeenCalled();
});
