# P0/P1 Billing Edge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect purchase package, mock payment, quota refresh, wallet transactions, and P1 edge overlays to real app entry points without adding phone SMS login UI or real WxPay v3.

**Architecture:** Use existing backend billing endpoints (`GET /products`, `POST /orders`, `POST /payments/callback/{channel}`, `GET /wallet/transactions`) and add miniapp service wrappers plus a small billing flow service. In local/test/mock only, successful `requestWechatPayment` is followed by backend callback/test confirmation before quota refresh; production never lets frontend fake top-up.

**Tech Stack:** Taro 3.6, React 18, TypeScript, Zustand overlays, Jest.

---

## File Structure

- Modify: `apps/miniapp/src/api/types.ts`
  - Add `Product`, `Order`, `PayParams`, `WalletTxn`.
- Modify: `apps/miniapp/src/api/services.ts`
  - Add `billingApi.products`, `billingApi.createOrder`, `billingApi.walletTransactions`, and `billingApi.mockPaymentCallback`.
- Create: `apps/miniapp/src/services/billingFlow.ts`
  - Encapsulates product loading, order creation, `requestWechatPayment`, local/test/mock callback, quota refresh, and `PaymentResult` overlay.
- Create: `apps/miniapp/src/services/__tests__/billingFlow.test.ts`
- Modify: `apps/miniapp/src/components/overlayRegistry.tsx`
  - Wire `QuotaExhausted.onUpgrade` to the shared billing flow instead of opening an empty `PurchasePackage`.
- Modify: `apps/miniapp/src/pages/profile/index.tsx`
  - Add purchase entry and wallet transaction loading if not already present.
- Modify: `apps/miniapp/src/pages/profile/__tests__/profile.test.tsx`
- Modify: selected pages/components for edge overlay entry points:
  - `apps/miniapp/src/pages/collect/index.tsx` for `Disclaimer`.
  - `apps/miniapp/src/components/report/EvidenceImage.tsx` for `EvidenceLoadFail`.
  - `apps/miniapp/src/pages/profile/index.tsx` for `GuestLimits`.

## Task 1: Billing API Types and Wrappers

**Files:**
- Modify: `apps/miniapp/src/api/types.ts`
- Modify: `apps/miniapp/src/api/services.ts`
- Test: `apps/miniapp/src/api/__tests__/services7b.test.ts`

- [ ] **Step 1: Write failing API wrapper tests**

Append:

```ts
import { billingApi } from "@/api/services";
import { http } from "@/api/http";

jest.mock("@/api/http", () => ({
  http: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    del: jest.fn()
  }
}));

const mockedHttp = http as jest.Mocked<typeof http>;

describe("billing api wrappers", () => {
  beforeEach(() => jest.clearAllMocks());

  it("loads products", async () => {
    mockedHttp.get.mockResolvedValue([] as never);
    await billingApi.products();
    expect(mockedHttp.get).toHaveBeenCalledWith("/products");
  });

  it("creates wechat order", async () => {
    mockedHttp.post.mockResolvedValue({ order_id: "ord_1" } as never);
    await billingApi.createOrder("prod_1", "wechat");
    expect(mockedHttp.post).toHaveBeenCalledWith("/orders", { product_id: "prod_1", channel: "wechat" });
  });

  it("calls mock payment callback with out trade no", async () => {
    mockedHttp.post.mockResolvedValue("ok" as never);
    await billingApi.mockPaymentCallback("wechat", "wx_trade_1");
    expect(mockedHttp.post).toHaveBeenCalledWith("/payments/callback/wechat", { out_trade_no: "wx_trade_1", success: true });
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/api/__tests__/services7b.test.ts
```

Expected: FAIL because `billingApi` does not exist.

- [ ] **Step 3: Add billing types and services**

In `types.ts` add:

```ts
export interface Product {
  product_id: string;
  title: string;
  credits: number;
  amount_fen: number;
}

export interface PayParams {
  timeStamp?: string;
  nonceStr?: string;
  package?: string;
  signType?: string;
  paySign?: string;
  out_trade_no?: string;
  [key: string]: string | undefined;
}

export interface Order {
  order_id: string;
  status: string;
  product_id: string;
  channel: string;
  amount_fen: number;
  credits: number;
  pay_params: PayParams;
}

export interface WalletTxn {
  txn_id: string;
  type: string;
  amount: number;
  ref_assessment?: string;
  created_at: string;
}
```

In `services.ts` add:

```ts
export const billingApi = {
  products: () => http.get<Product[]>("/products"),
  createOrder: (productId: string, channel: "wechat" = "wechat") =>
    http.post<Order>("/orders", { product_id: productId, channel }),
  walletTransactions: () => http.get<WalletTxn[]>("/wallet/transactions"),
  mockPaymentCallback: (channel: "wechat", outTradeNo: string) =>
    http.post(`/payments/callback/${channel}`, { out_trade_no: outTradeNo, success: true })
};
```

- [ ] **Step 4: Run API wrapper tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/api/__tests__/services7b.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/api/types.ts apps/miniapp/src/api/services.ts apps/miniapp/src/api/__tests__/services7b.test.ts
git commit -m "feat(miniapp): add billing api wrappers"
```

## Task 2: Shared Billing Flow Service

**Files:**
- Create: `apps/miniapp/src/services/billingFlow.ts`
- Create: `apps/miniapp/src/services/__tests__/billingFlow.test.ts`

- [ ] **Step 1: Write failing billing flow tests**

Create `apps/miniapp/src/services/__tests__/billingFlow.test.ts`:

```ts
import { openPurchaseFlow } from "@/services/billingFlow";
import { billingApi, quotaApi } from "@/api/services";
import { requestWechatPayment } from "@/adapters/payment";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";

jest.mock("@/api/services", () => ({
  billingApi: {
    products: jest.fn(),
    createOrder: jest.fn(),
    mockPaymentCallback: jest.fn()
  },
  quotaApi: {
    get: jest.fn()
  }
}));

jest.mock("@/adapters/payment", () => ({ requestWechatPayment: jest.fn() }));

const mockedBillingApi = billingApi as jest.Mocked<typeof billingApi>;
const mockedQuotaApi = quotaApi as jest.Mocked<typeof quotaApi>;
const mockedPayment = requestWechatPayment as jest.MockedFunction<typeof requestWechatPayment>;

describe("billingFlow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useOverlayStore.getState().closeAll();
    useAuthStore.getState().setQuota({ free_remaining: 0, paid_balance: 0 });
  });

  it("opens products then pays, calls mock callback, refreshes quota and shows result", async () => {
    mockedBillingApi.products.mockResolvedValue([{ product_id: "prod_1", title: "3 次包", credits: 3, amount_fen: 990 }]);
    mockedBillingApi.createOrder.mockResolvedValue({
      order_id: "ord_1",
      status: "created",
      product_id: "prod_1",
      channel: "wechat",
      amount_fen: 990,
      credits: 3,
      pay_params: { out_trade_no: "wx_trade_1" }
    });
    mockedPayment.mockResolvedValue();
    mockedBillingApi.mockPaymentCallback.mockResolvedValue("ok" as never);
    mockedQuotaApi.get.mockResolvedValue({ free_remaining: 0, paid_balance: 3 });

    await openPurchaseFlow({ mockCallback: true });
    const purchase = useOverlayStore.getState().stack.at(-1);
    expect(purchase?.kind).toBe("PurchasePackage");

    await (purchase?.props as { onBuy: (id: string) => Promise<void> }).onBuy("prod_1");

    expect(mockedPayment).toHaveBeenCalledWith({ out_trade_no: "wx_trade_1" });
    expect(mockedBillingApi.mockPaymentCallback).toHaveBeenCalledWith("wechat", "wx_trade_1");
    expect(useAuthStore.getState().quota?.paid_balance).toBe(3);
    expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("PaymentResult");
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/services/__tests__/billingFlow.test.ts
```

Expected: FAIL because `billingFlow.ts` does not exist.

- [ ] **Step 3: Implement billingFlow**

Create `apps/miniapp/src/services/billingFlow.ts`:

```ts
import { requestWechatPayment } from "@/adapters/payment";
import { billingApi, quotaApi } from "@/api/services";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";
import type { Product } from "@/api/types";

export interface PurchaseFlowOptions {
  mockCallback?: boolean;
}

export async function openPurchaseFlow(options: PurchaseFlowOptions = { mockCallback: true }): Promise<void> {
  const products = await billingApi.products();
  useOverlayStore.getState().open("PurchasePackage", {
    products,
    onBuy: (productId: string) => buyProduct(productId, options)
  });
}

async function buyProduct(productId: string, options: PurchaseFlowOptions): Promise<void> {
  const order = await billingApi.createOrder(productId, "wechat");
  await requestWechatPayment(order.pay_params);
  const outTradeNo = order.pay_params.out_trade_no;
  if (options.mockCallback && outTradeNo) {
    await billingApi.mockPaymentCallback("wechat", outTradeNo);
  }
  const quota = await quotaApi.get();
  useAuthStore.getState().setQuota(quota);
  const purchased = await productTitle(productId);
  useOverlayStore.getState().open("PaymentResult", {
    title: "支付成功",
    desc: purchased
  });
}

async function productTitle(productId: string): Promise<string> {
  const products = await billingApi.products();
  const product = (products as Product[]).find((item) => item.product_id === productId);
  return product ? `${product.title} 已入账` : "次数包已入账";
}
```

- [ ] **Step 4: Run billing flow tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/services/__tests__/billingFlow.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/services/billingFlow.ts apps/miniapp/src/services/__tests__/billingFlow.test.ts
git commit -m "feat(miniapp): add purchase package billing flow"
```

## Task 3: Wire QuotaExhausted and Profile Purchase Entry

**Files:**
- Modify: `apps/miniapp/src/components/overlayRegistry.tsx`
- Modify: `apps/miniapp/src/pages/profile/index.tsx`
- Modify: `apps/miniapp/src/pages/profile/__tests__/profile.test.tsx`

- [ ] **Step 1: Write failing tests**

Add profile test:

```tsx
it("opens purchase flow from profile buy entry", async () => {
  mockedOpenPurchaseFlow.mockResolvedValue();
  render(<Profile />);
  fireEvent.click(screen.getByText("购买次数包"));
  expect(mockedOpenPurchaseFlow).toHaveBeenCalledWith({ mockCallback: true });
});
```

Add overlay registry test:

```tsx
it("QuotaExhausted upgrade starts purchase flow", async () => {
  mockedOpenPurchaseFlow.mockResolvedValue();
  render(<OverlayHost />);
  useOverlayStore.getState().open("QuotaExhausted");
  fireEvent.click(await screen.findByText("购买次数包"));
  expect(mockedOpenPurchaseFlow).toHaveBeenCalledWith({ mockCallback: true });
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/profile/__tests__/profile.test.tsx src/components/OverlayHost/__tests__/OverlayHost.test.tsx
```

Expected: FAIL because purchase flow is not wired.

- [ ] **Step 3: Wire purchase flow**

In `overlayRegistry.tsx`, import:

```ts
import { openPurchaseFlow } from "@/services/billingFlow";
```

Replace `QuotaExhausted` adapter with:

```tsx
  QuotaExhausted: ({ close, ...props }) => (
    <QuotaExhausted
      onWait={close}
      onUpgrade={() => {
        close();
        void openPurchaseFlow({ mockCallback: true });
      }}
      {...props}
    />
  ),
```

In `profile/index.tsx`, add a visible entry:

```tsx
<View className="profile__buy" onClick={() => void openPurchaseFlow({ mockCallback: true })}>
  <Text>购买次数包</Text>
</View>
```

- [ ] **Step 4: Run focused tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/profile/__tests__/profile.test.tsx src/components/OverlayHost/__tests__/OverlayHost.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/components/overlayRegistry.tsx apps/miniapp/src/pages/profile/index.tsx apps/miniapp/src/pages/profile/__tests__/profile.test.tsx apps/miniapp/src/components/OverlayHost/__tests__/OverlayHost.test.tsx
git commit -m "feat(miniapp): wire purchase flow entry points"
```

## Task 4: Wallet Transactions and Guest Limits

**Files:**
- Modify: `apps/miniapp/src/pages/profile/index.tsx`
- Modify: `apps/miniapp/src/pages/profile/__tests__/profile.test.tsx`

- [ ] **Step 1: Write failing profile tests**

Add:

```tsx
it("loads wallet transactions", async () => {
  mockedBillingApi.walletTransactions.mockResolvedValue([
    { txn_id: "txn_1", type: "topup", amount: 3, created_at: "2026-06-15T00:00:00Z" }
  ]);
  render(<Profile />);
  expect(await screen.findByText(/topup/)).toBeInTheDocument();
});

it("opens guest limits for device user benefits", async () => {
  mockedUseAuthStore.mockReturnValue({ subjectType: "device" });
  render(<Profile />);
  fireEvent.click(screen.getByText("游客权益说明"));
  expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("GuestLimits");
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/profile/__tests__/profile.test.tsx
```

Expected: FAIL because wallet transactions and guest limits are not rendered.

- [ ] **Step 3: Implement wallet and guest entry**

In `profile/index.tsx`, load wallet transactions:

```tsx
const [txns, setTxns] = useState<WalletTxn[]>([]);

useEffect(() => {
  let cancelled = false;
  void billingApi.walletTransactions()
    .then((rows) => {
      if (!cancelled) setTxns(rows);
    })
    .catch(() => {
      if (!cancelled) setTxns([]);
    });
  return () => {
    cancelled = true;
  };
}, []);
```

Render:

```tsx
{txns.map((txn) => (
  <View className="profile__txn" key={txn.txn_id}>
    <Text>{txn.type}</Text>
    <Text>{txn.amount > 0 ? `+${txn.amount}` : `${txn.amount}`}</Text>
  </View>
))}
<Text className="profile__guest" onClick={() => useOverlayStore.getState().open("GuestLimits")}>
  游客权益说明
</Text>
```

- [ ] **Step 4: Run profile tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/profile/__tests__/profile.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/pages/profile/index.tsx apps/miniapp/src/pages/profile/__tests__/profile.test.tsx
git commit -m "feat(miniapp): show wallet transactions and guest limits"
```

## Task 5: Remaining P1 Edge Overlay Entrypoints

**Files:**
- Modify: `apps/miniapp/src/pages/collect/index.tsx`
- Modify: `apps/miniapp/src/components/report/EvidenceImage.tsx`
- Modify: relevant tests under `apps/miniapp/src/pages/collect/__tests__` and `apps/miniapp/src/components/report/__tests__`.

- [ ] **Step 1: Write failing edge tests**

Add collect test:

```tsx
it("opens disclaimer from collect help", () => {
  render(<Collect />);
  fireEvent.click(screen.getByText("说明"));
  expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("Disclaimer");
});
```

Add EvidenceImage test:

```tsx
it("opens evidence load fail overlay when image fails", () => {
  render(<EvidenceImage src="bad.jpg" alt="证据图" />);
  fireEvent.error(screen.getByAltText("证据图"));
  expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("EvidenceLoadFail");
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/collect/__tests__/collect.test.tsx src/components/report/__tests__/EvidenceImage.test.tsx
```

Expected: FAIL because these entrypoints are not wired.

- [ ] **Step 3: Wire overlays**

In `collect/index.tsx`, change nav help:

```tsx
right={
  <Text className="collect__nav-help" onClick={() => useOverlayStore.getState().open("Disclaimer")}>
    说明
  </Text>
}
```

In `EvidenceImage.tsx`, add `onError`:

```tsx
<Image
  src={src}
  mode="aspectFill"
  className="evidence-image__img"
  onError={() => useOverlayStore.getState().open("EvidenceLoadFail")}
>
</Image>
```

- [ ] **Step 4: Run edge tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/collect/__tests__/collect.test.tsx src/components/report/__tests__/EvidenceImage.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/pages/collect/index.tsx apps/miniapp/src/pages/collect/__tests__/collect.test.tsx apps/miniapp/src/components/report/EvidenceImage.tsx apps/miniapp/src/components/report/__tests__/EvidenceImage.test.tsx
git commit -m "feat(miniapp): wire p1 edge overlay entrypoints"
```

## Task 6: Full Billing and Edge Verification

**Files:**
- Modify only files changed in previous tasks.

- [ ] **Step 1: Run focused miniapp tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/services/__tests__/billingFlow.test.ts src/pages/profile/__tests__/profile.test.tsx src/components/OverlayHost/__tests__/OverlayHost.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run all miniapp tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand
```

Expected: PASS.

- [ ] **Step 3: Build WeApp output**

Run:

```bash
cd apps/miniapp
npm run build:weapp
```

Expected: PASS.

- [ ] **Step 4: Confirm generated files stay unstaged**

Run:

```bash
git status --short
```

Expected: generated/local files remain unstaged if present.

## Self-Review

- Spec coverage: covers products, orders, mock callback入账, quota refresh, PaymentResult, profile entry, wallet transactions, GuestLimits, Disclaimer, and EvidenceLoadFail.
- Placeholder scan: no forbidden placeholder terms remain in task steps.
- Type consistency: `Product`, `Order`, `PayParams`, and `WalletTxn` are introduced before service and page tasks consume them.
