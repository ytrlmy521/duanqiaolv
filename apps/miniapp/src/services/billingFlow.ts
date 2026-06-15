import Taro from "@tarojs/taro";
import type { BillingProduct, MockPaymentCallbackPayload, WalletTransaction } from "@/api/types";
import { billingApi, quotaApi } from "@/api/services";
import { requestWechatPayment } from "@/adapters/payment";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";

const PACKAGE_CREDITS: Record<string, number> = {
  a: 5,
  b: 10,
  c: 30
};

function formatAmount(amountFen: number): string {
  return (amountFen / 100).toFixed(2);
}

function extractPayParams(source: Record<string, unknown> | { params: Record<string, unknown> }): Record<string, string> {
  const raw = "params" in source && source.params && typeof source.params === "object"
    ? source.params
    : source;
  return Object.entries(raw).reduce<Record<string, string>>((acc, [key, value]) => {
    if (value == null) return acc;
    acc[key] = String(value);
    return acc;
  }, {});
}

function shouldTriggerMockCallback(): boolean {
  const base = process.env.TARO_APP_API_BASE ?? "";
  return process.env.NODE_ENV === "test" || /localhost|127\.0\.0\.1|10\.|mock/i.test(base);
}

function resolveProduct(products: BillingProduct[], packageId: string): BillingProduct {
  const credits = PACKAGE_CREDITS[packageId];
  const product = products.find((item) => item.credits === credits) ?? products[0];
  if (!product) {
    throw new Error("NO_BILLING_PRODUCTS");
  }
  return product;
}

async function refreshQuota(): Promise<void> {
  const quota = await quotaApi.get();
  useAuthStore.getState().setQuota({
    freeRemaining: quota.free_remaining,
    paidBalance: quota.paid_balance
  });
}

async function settleLocalMockPayment(outTradeNo: string): Promise<void> {
  if (!shouldTriggerMockCallback()) return;
  const payload: MockPaymentCallbackPayload = {
    out_trade_no: outTradeNo,
    success: true
  };
  await billingApi.mockPaymentCallback("wechat", payload);
}

async function runPurchase(products: BillingProduct[], packageId: string): Promise<void> {
  const overlay = useOverlayStore.getState();
  const product = resolveProduct(products, packageId);
  const order = await billingApi.createOrder(product.product_id, "wechat");
  const payParams = extractPayParams(order.pay_params);
  await requestWechatPayment(payParams);
  if (payParams.out_trade_no) {
    await settleLocalMockPayment(payParams.out_trade_no);
  }
  await refreshQuota();

  overlay.closeAll();
  overlay.open("PaymentResult", {
    amount: formatAmount(order.amount_fen),
    count: String(order.credits),
    onHome: () => {
      useOverlayStore.getState().closeAll();
      void Taro.switchTab({ url: "/pages/home/index" });
    },
    onStart: () => {
      useOverlayStore.getState().closeAll();
      void Taro.switchTab({ url: "/pages/home/index" });
    }
  });
}

export async function loadProducts(): Promise<BillingProduct[]> {
  return billingApi.products();
}

export async function loadWalletTransactions(): Promise<WalletTransaction[]> {
  return billingApi.walletTransactions();
}

export async function openPurchaseFlow(): Promise<void> {
  const products = await loadProducts();
  useOverlayStore.getState().open("PurchasePackage", {
    onBuy: async (packageId: string) => runPurchase(products, packageId)
  });
}
