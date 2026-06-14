/**
 * 边缘态 / 弹层组件统一导出（设计稿 ⑪–㊴，共 29 屏）。
 *
 * 分组：
 * - 核心弹层/全屏态（C）：登录、配额、质检打回、真实性、评测失败、分享、删除
 * - 账户/上传/质检（D）：游客、迁移、上传失败、低置信、择优、图片删改、L2、重拍、非同窗、免责、证据失败
 * - 系统/报告/支付（E）：排队、超时、维护、状态恢复、不可鉴定、重命名、隐私、新版本、购买、支付、限流
 */

// 原语
export { Sheet } from "./Sheet";
export { IconBadge, Tick, Btn, GhostBtn, LinkBtn, StateScreen, StateKicker } from "./ui";

// C 档
export { LoginSheet } from "./LoginSheet";
export { QuotaExhausted } from "./QuotaExhausted";
export { QualityReject } from "./QualityReject";
export { AuthFail } from "./AuthFail";
export { AnalysisFail } from "./AnalysisFail";
export { ShareSheet } from "./ShareSheet";
export { DeleteConfirm } from "./DeleteConfirm";

// D 档
export { GuestLimits } from "./GuestLimits";
export { DataMigration } from "./DataMigration";
export { UploadFail } from "./UploadFail";
export { LowConfAngle } from "./LowConfAngle";
export { MultiPickBest } from "./MultiPickBest";
export { ImgSlotAction } from "./ImgSlotAction";
export { L2HardReject } from "./L2HardReject";
export { ReshootList } from "./ReshootList";
export { MultiWindowWarn } from "./MultiWindowWarn";
export { Disclaimer } from "./Disclaimer";
export { EvidenceLoadFail } from "./EvidenceLoadFail";

// E 档
export { Queued } from "./Queued";
export { Timeout } from "./Timeout";
export { ServiceDown } from "./ServiceDown";
export { StateResume } from "./StateResume";
export { UnassessableReport } from "./UnassessableReport";
export { RenameRecord } from "./RenameRecord";
export { DeletePrivacy } from "./DeletePrivacy";
export { NewVersionAlert } from "./NewVersionAlert";
export { PurchasePackage } from "./PurchasePackage";
export { PaymentResult } from "./PaymentResult";
export { RateLimited } from "./RateLimited";
