# AGENTS.md

> **本项目的 agent 规则唯一真相源是 [`CLAUDE.md`](./CLAUDE.md)。** 本文件曾是它的副本，
> 为避免双份维护漂移，已退化为薄壳——任何 agent（Codex / Claude / 其他）开工前请读 `CLAUDE.md`，
> 不要在此重复正文。

## 一句话项目性质

「窗鉴」——系统窗（铝合金门窗）AI 自动评分小程序的 monorepo：`contracts/`（契约）·
`apps/miniapp/`（Taro 前端）· `services/api/`（Java 后端）· `services/cv/`（Python 算法）。

## 核心铁律（红线，必须知道）

**绝不评测证据中看不到的东西。** 任何维度若图中无可观测证据 → 弃权，不计入总分，不凭先验猜测。
聚合、报告、配额、Prompt 的实现都必须尊重这条。

完整的架构、技术栈、计划状态、命令速查、开发规范、约定 —— 全部见 `CLAUDE.md`。
