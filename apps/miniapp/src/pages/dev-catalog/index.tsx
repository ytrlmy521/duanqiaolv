import { useState } from "react";
import { View, Text, ScrollView } from "@tarojs/components";
import { StatusBar } from "@/components/StatusBar";
import "./index.scss";

// ─── 懒工厂（点击时才执行，避免模块初始化时批量 createElement）──────
import { LoginSheet } from "@/components/edge/LoginSheet";
import { QuotaExhausted } from "@/components/edge/QuotaExhausted";
import { QualityReject } from "@/components/edge/QualityReject";
import { AuthFail } from "@/components/edge/AuthFail";
import { AnalysisFail } from "@/components/edge/AnalysisFail";
import { ShareSheet } from "@/components/edge/ShareSheet";
import { DeleteConfirm } from "@/components/edge/DeleteConfirm";
import { GuestLimits } from "@/components/edge/GuestLimits";
import { DataMigration } from "@/components/edge/DataMigration";
import { UploadFail } from "@/components/edge/UploadFail";
import { LowConfAngle } from "@/components/edge/LowConfAngle";
import { MultiPickBest } from "@/components/edge/MultiPickBest";
import { ImgSlotAction } from "@/components/edge/ImgSlotAction";
import { L2HardReject } from "@/components/edge/L2HardReject";
import { ReshootList } from "@/components/edge/ReshootList";
import { MultiWindowWarn } from "@/components/edge/MultiWindowWarn";
import { Disclaimer } from "@/components/edge/Disclaimer";
import { EvidenceLoadFail } from "@/components/edge/EvidenceLoadFail";
import { Queued } from "@/components/edge/Queued";
import { Timeout } from "@/components/edge/Timeout";
import { ServiceDown } from "@/components/edge/ServiceDown";
import { StateResume } from "@/components/edge/StateResume";
import { UnassessableReport } from "@/components/edge/UnassessableReport";
import { RenameRecord } from "@/components/edge/RenameRecord";
import { DeletePrivacy } from "@/components/edge/DeletePrivacy";
import { NewVersionAlert } from "@/components/edge/NewVersionAlert";
import { PurchasePackage } from "@/components/edge/PurchasePackage";
import { PaymentResult } from "@/components/edge/PaymentResult";
import { RateLimited } from "@/components/edge/RateLimited";

type Factory = () => JSX.Element;

interface CatalogItem { id: string; name: string; make: Factory }
interface CatalogGroup { label: string; color: string; items: CatalogItem[] }

const GROUPS: CatalogGroup[] = [
  {
    label: "C · 核心弹层 / 全屏",
    color: "#1F6FEB",
    items: [
      { id: "LoginSheet",     name: "登录弹层",           make: () => <LoginSheet /> },
      { id: "QuotaExhausted", name: "配额不足",           make: () => <QuotaExhausted /> },
      { id: "QualityReject",  name: "图片质检打回（暗）", make: () => <QualityReject /> },
      { id: "AuthFail",       name: "真实性校验失败",     make: () => <AuthFail /> },
      { id: "AnalysisFail",   name: "评测失败重试",       make: () => <AnalysisFail /> },
      { id: "ShareSheet",     name: "分享导出弹层",       make: () => <ShareSheet /> },
      { id: "DeleteConfirm",  name: "删除确认弹层",       make: () => <DeleteConfirm /> }
    ]
  },
  {
    label: "D · 账户 / 上传 / 质检",
    color: "#C77700",
    items: [
      { id: "GuestLimits",     name: "游客功能对比",     make: () => <GuestLimits /> },
      { id: "DataMigration",   name: "游客数据迁移",     make: () => <DataMigration /> },
      { id: "UploadFail",      name: "上传失败明细",     make: () => <UploadFail /> },
      { id: "LowConfAngle",    name: "低置信图位指认",   make: () => <LowConfAngle /> },
      { id: "MultiPickBest",   name: "多图择优明细",     make: () => <MultiPickBest /> },
      { id: "ImgSlotAction",   name: "图片删改操作",     make: () => <ImgSlotAction /> },
      { id: "L2HardReject",    name: "L2 硬打回（暗）", make: () => <L2HardReject /> },
      { id: "ReshootList",     name: "逐图位重拍清单",   make: () => <ReshootList /> },
      { id: "MultiWindowWarn", name: "非同窗警告",       make: () => <MultiWindowWarn /> },
      { id: "Disclaimer",      name: "免责声明",         make: () => <Disclaimer /> },
      { id: "EvidenceLoadFail",name: "证据图加载失败",   make: () => <EvidenceLoadFail /> }
    ]
  },
  {
    label: "E · 系统 / 报告 / 支付",
    color: "#1F9D63",
    items: [
      { id: "Queued",             name: "排队等候",         make: () => <Queued /> },
      { id: "Timeout",            name: "分析超时",         make: () => <Timeout /> },
      { id: "ServiceDown",        name: "服务维护中",       make: () => <ServiceDown /> },
      { id: "StateResume",        name: "状态恢复时间线",   make: () => <StateResume /> },
      { id: "UnassessableReport", name: "不可鉴定报告",     make: () => <UnassessableReport /> },
      { id: "RenameRecord",       name: "重命名记录",       make: () => <RenameRecord /> },
      { id: "DeletePrivacy",      name: "删除后隐私清理",   make: () => <DeletePrivacy /> },
      { id: "NewVersionAlert",    name: "补全新版本对比",   make: () => <NewVersionAlert /> },
      { id: "PurchasePackage",    name: "购买次数包",       make: () => <PurchasePackage /> },
      { id: "PaymentResult",      name: "支付成功",         make: () => <PaymentResult /> },
      { id: "RateLimited",        name: "限流冷却",         make: () => <RateLimited /> }
    ]
  }
];

const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

function Preview({ id, onBack }: { id: string; onBack: () => void }) {
  const item = ALL_ITEMS.find((i) => i.id === id);
  if (!item) return null;
  return (
    <View className="dc-preview">
      <View className="dc-back" onClick={onBack}>
        <Text className="dc-back-arrow">←</Text>
        <Text className="dc-back-text">返回目录</Text>
      </View>
      <View className="dc-preview-frame">{item.make()}</View>
    </View>
  );
}

export default function DevCatalog() {
  const [active, setActive] = useState<string | null>(null);

  if (active) {
    return <Preview id={active} onBack={() => setActive(null)} />;
  }

  return (
    <View className="dc">
      <StatusBar />
      <View className="dc-head">
        <Text className="dc-head-title">边缘态预览目录</Text>
        <Text className="dc-head-sub">{`DEV · ${ALL_ITEMS.length} 屏`}</Text>
      </View>
      <ScrollView className="dc-scroll" scrollY>
        {GROUPS.map((g) => (
          <View key={g.label} className="dc-group">
            <View className="dc-group-label" style={{ borderLeftColor: g.color }}>
              <Text className="dc-group-label-text">{g.label}</Text>
            </View>
            {g.items.map((item) => (
              <View className="dc-row" key={item.id} onClick={() => setActive(item.id)}>
                <Text className="dc-row-name">{item.name}</Text>
                <Text className="dc-row-id">{item.id}</Text>
                <Text className="dc-row-arrow">›</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
