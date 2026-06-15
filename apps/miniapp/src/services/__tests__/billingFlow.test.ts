import Taro from "@tarojs/taro";
import { billingApi, quotaApi } from "@/api/services";
import { requestWechatPayment } from "@/adapters/payment";
import {
  loadProducts,
  loadWalletTransactions,
  openPurchaseFlow
} from "@/services/billingFlow";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";

jest.mock("@/api/services", () => ({
  billingApi: {
    products: jest.fn(),
    createOrder: jest.fn(),
    walletTransactions: jest.fn(),
    mockPaymentCallback: jest.fn()
  },
  quotaApi: {
    get: jest.fn()
  }
}));

jest.mock("@/adapters/payment", () => ({
  requestWechatPayment: jest.fn()
}));

describe("billingFlow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Taro as unknown as { switchTab: jest.Mock }).switchTab = jest.fn();
    useOverlayStore.setState({ stack: [] });
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "user",
      isLoggedIn: true,
      freeRemaining: 1,
      paidBalance: 0
    });
    process.env.NODE_ENV = "test";
  });

  it("loads products from billing api", async () => {
    (billingApi.products as jest.Mock).mockResolvedValue([
      { product_id: "pkg_10", title: "10 次包", credits: 10, amount_fen: 1790 }
    ]);

    await expect(loadProducts()).resolves.toEqual([
      { product_id: "pkg_10", title: "10 次包", credits: 10, amount_fen: 1790 }
    ]);
    expect(billingApi.products).toHaveBeenCalledTimes(1);
  });

  it("loads wallet transactions from billing api", async () => {
    (billingApi.walletTransactions as jest.Mock).mockResolvedValue([
      { txn_id: "txn_1", type: "purchase", amount: 10, created_at: "2026-06-15T10:00:00Z" }
    ]);

    await expect(loadWalletTransactions()).resolves.toEqual([
      { txn_id: "txn_1", type: "purchase", amount: 10, created_at: "2026-06-15T10:00:00Z" }
    ]);
    expect(billingApi.walletTransactions).toHaveBeenCalledTimes(1);
  });

  it("opens purchase overlay and completes mock payment settlement", async () => {
    (billingApi.products as jest.Mock).mockResolvedValue([
      { product_id: "pkg_5", title: "5 次包", credits: 5, amount_fen: 990 },
      { product_id: "pkg_10", title: "10 次包", credits: 10, amount_fen: 1790 },
      { product_id: "pkg_30", title: "30 次包", credits: 30, amount_fen: 3990 }
    ]);
    (billingApi.createOrder as jest.Mock).mockResolvedValue({
      order_id: "order_1",
      product_id: "pkg_10",
      channel: "wechat",
      amount_fen: 1790,
      status: "created",
      credits: 10,
      pay_params: {
        params: {
          timeStamp: "1",
          nonceStr: "n",
          package: "p",
          signType: "RSA",
          paySign: "s",
          out_trade_no: "wx_trade_1"
        }
      }
    });
    (quotaApi.get as jest.Mock).mockResolvedValue({
      free_remaining: 1,
      paid_balance: 10
    });

    await openPurchaseFlow();

    const purchaseEntry = useOverlayStore.getState().top();
    expect(purchaseEntry?.kind).toBe("PurchasePackage");

    const onBuy = purchaseEntry?.props?.onBuy as ((id: string) => Promise<void>) | undefined;
    expect(onBuy).toBeDefined();
    await onBuy?.("b");

    expect(billingApi.createOrder).toHaveBeenCalledWith("pkg_10", "wechat");
    expect(requestWechatPayment).toHaveBeenCalledWith(
      expect.objectContaining({ package: "p", paySign: "s", out_trade_no: "wx_trade_1" })
    );
    expect(billingApi.mockPaymentCallback).toHaveBeenCalledWith("wechat", {
      out_trade_no: "wx_trade_1",
      success: true
    });
    expect(quotaApi.get).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().paidBalance).toBe(10);

    const resultEntry = useOverlayStore.getState().top();
    expect(resultEntry?.kind).toBe("PaymentResult");
    expect(resultEntry?.props).toEqual(
      expect.objectContaining({ amount: "17.90", count: "10" })
    );
  });

  it("opens payment result actions that route back home", async () => {
    (billingApi.products as jest.Mock).mockResolvedValue([
      { product_id: "pkg_10", title: "10 次包", credits: 10, amount_fen: 1790 }
    ]);
    (billingApi.createOrder as jest.Mock).mockResolvedValue({
      order_id: "order_2",
      product_id: "pkg_10",
      channel: "wechat",
      amount_fen: 1790,
      status: "created",
      credits: 10,
      pay_params: { params: { out_trade_no: "wx_trade_2" } }
    });
    (quotaApi.get as jest.Mock).mockResolvedValue({
      free_remaining: 1,
      paid_balance: 10
    });

    await openPurchaseFlow();
    const onBuy = useOverlayStore.getState().top()?.props?.onBuy as (id: string) => Promise<void>;
    await onBuy("a");

    const resultProps = useOverlayStore.getState().top()?.props as
      | { onHome?: () => void; onStart?: () => void }
      | undefined;
    resultProps?.onHome?.();
    expect(Taro.switchTab).toHaveBeenCalledWith({ url: "/pages/home/index" });
  });
});
