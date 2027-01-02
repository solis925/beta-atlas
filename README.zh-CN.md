[English](README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

# BetaAtlas

[![CI](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml)
[![Daily Market Data Update](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml)

**在线网站：** https://solis925.github.io/beta-atlas/

**BetaAtlas** 是一个开源、纯静态架构的机构级全球美股与跨资产数据分析平台，整合 **CNN 恐惧与贪婪指数**（含 84 只全球市场广度脉动条与关注清单）、**11 大板块相对轮动图（RRG）**、跨资产相关性体制对比，以及在浏览器端实时计算的 **投资组合风险、Carino 逐资产归因、多因子回归与样本外动态实验室**。

网页界面支持 **繁体中文（默认）**、**简体中文** 与 **英文** 实时切换，内置 **WCAG AA 验证暗／浅双主题**、**View Transitions 平滑转场**、无障碍 **`⌘K` / `Ctrl+K` 命令面板**、全局键盘快捷键（`1 / 2 / 3 / T / D / F`）、**全站数据覆盖区间弹窗**，以及串联 `.github/ISSUE_TEMPLATE/` 的 **内置意见反馈与 ETF 许愿闭环**。

---

## 系统架构

```mermaid
flowchart LR
    A["GitHub Actions 定时调度<br/>(美股交易日 UTC 22:30)"] --> B["Python ETL 数据管线<br/>CNN Fear & Greed + yfinance (84 只全球标的)"]
    B --> C["指标计算与契约校验<br/>RRG · Z-Score · RSI · 相关性 · 情绪统计"]
    C --> D["静态 JSON 快照<br/>frontend/public/data/*.json"]
    D -->|实质变动才触发 workflow_call| E["Next.js 15 静态导出<br/>output: export + .nojekyll"]
    E --> F["GitHub Pages CDN<br/>solis925.github.io/beta-atlas/"]
    F --> G["浏览器端量化引擎 (TypeScript)<br/>Carino 归因 · 凸优化器 · Walk-Forward OOS · OLS"]
```

### 核心设计与数据覆盖透明度
- **84 只全球跨资产标的池（2006–2026 完整 21 年价格矩阵）**：涵盖美股与全球宽基（`SPY`, `QQQ`, `VT`, `RSP`）、11 大板块、23 只大型龙头股（`TSM`, `AMD`, `PLTR`、Mag 7）、**国际市场**（`DXJ`, `EWJ`, `HEFA`, `VGK`, `EWT`, `EWY`, `INDA`, `FXI`, `EWZ`, `VXUS`）、**主题与因子 ETF**（`SMH`, `VNQ`, `ITA`, `ARKK`, `MTUM`, `SPMO`, `QUAL`, `USMV`, `VTV`, `VUG`, `AVUV`, `JEPI`, `JEPQ`）以及 **债券／商品／管理期货 CTA／比特币 ETF**（`AGG`, `SGOV`, `TIP`, `GDX`, `DBC`, `DBMF`, `VIG`, `IBIT`）；每只均标注实际上市起始日（`first_date`）并实时提示共同回测起点受限标的。
- **无后端静态交付与版本化缓存**：美股收盘后由 GitHub Actions 自动抓取校验并具备休市日防空更新 diff 过滤；仅 `meta.json` 禁用缓存，其余大文件采用版本化浏览器磁盘缓存并按需懒加载 `universe_prices.json`。
- **数据覆盖弹窗与社区许愿闭环**：点击顶栏覆盖胶囊（`2006–2026 · 84`）查看全站各模块起讫年份与日数；点击“意见反馈”或在任意 0 结果搜索处直接打开预填 GitHub Issue 模板＋一键复制的许愿表单。

---

## 核心模块

1. **市场情绪与雷达（Sentiment & Radar）**
   - **市场广度脉动条与我的关注清单 Watchlist ★**：单行红绿宽度比例条呈现 84 只当日涨跌家数、超买／超卖计数与可点击的当日最强／最弱标的；支持每行星标收藏（本地持久化）并一键将关注清单等权带入组合实验室。
   - **CNN 恐惧贪婪仪表盘与无前视体制统计**：`0–100` 仪表盘搭配 Δ 差值、历史百分位、`3M / 6M / YTD / 全部` 走势叠加 `SMA20`、7 大驱动因子，以及严格 `t-1` 次日对齐 vs 同日体制表现。
   - **84 只异动扫描表与个股快速检视抽屉（含 `DXJ vs EWJ` 与 `HEFA vs EFA` 两组汇率对冲实证卡）**：支持国际市场／主题因子分类、52 周区间条、异动快筛、CSV 导出、上市年份微标，以及滑出式 **快速检视抽屉**（`60D / 1Y` 走势＋`SMA20/50`），查看 `DXJ / EWJ` 或 `HEFA / EFA` 时自动呈现日元与发达市场汇率对冲实证对照卡。

2. **板块轮动图（Sector Rotation）**
   - **交互式 11 大板块 RRG 轮动图**：呈现周线真实起讫覆盖徽章、**四象限广度筛选条**、`4W / 8W / 12W / 26W` 尾巴、同步时间轴回放（含未完成周徽章）、双板块对比（`20D / 40D / 60D`），并支持一键将领先／改善象限等权带入组合实验室。
   - **跨资产相关性与体制差值矩阵**：提供 `近 60 日`、`20 年全期 (2006–2026)`、`恐惧期 VIX > 25` 与 **`Δ 60D−20Y`**、**`Δ VIX−20Y`** 五种视图；点击非对角线格展开三体制配对对比卡。

3. **组合风险实验室（Portfolio Risk Lab）**
   - **9 组全球预设、本地收藏夹与 84 只可搜索快选器**：内置 `经典 60/40`、`全天候`、`科技巨头`、`防御高息`、`永久组合`、`全球分散 60/40`、`日股对冲哑铃 (DXJ + SMH)`、`多因子质量防御`、`动量＋CTA 危机超额 (Momentum + CTA Crisis Alpha: SPMO + DXJ + DBMF)`，搭配本地自定义组合收藏、6px 彩色配置条与 `limitingTicker` 一键移除恢复完整区间。
   - **Carino 逐资产绩效与风险归因 ＋ What-if 剔除试算**：4 模式财务瀑布图（**累计贡献 pp**／**年化贡献 pp**／**美元损益 $**／**最大回撤归因 pp**）、**资金权重 vs 回报贡献 vs 风险贡献三柱对比**、可排序明细表与合计行，以及每行一键 **`What-if 剔除试算`**（自动锁定基准快照显示顶部 KPI 实时 `Δ`）。
   - **凸优化器、组合健康诊断与 Walk-Forward OOS ERC**：一键求解 5 种机构配置（`Min-Vol`、`Max-Sharpe`、`1/N`、`风险平价 ERC`、`最大分散度`）、25 点精确前沿＋Sharpe 色阶点云、**组合健康与真实分散度诊断**（权重有效标的数 vs 风险有效标的数、分散化比率、最大回撤对冲功臣）、**5 模式再平衡横向对比表**，以及净值图可切换叠加 **Walk-Forward 严格样本外动态 ERC (OOS)** 曲线。
   - **危机联动高亮、因子归因与前向模拟**：点击 **6 大历史危机压力测试** 同步在净值与回撤图以 `markArea` 标亮区间（支持 `指数化 100 / 美元 $`、`线性 / 对数 Log`、DCA、A/B 快照），并含 **9 项进阶尾部指标**、**前五大回撤表**、**6 因子 Proxy OLS 归因**、**假设宏观冲击模拟器**、**Block Bootstrap 前向扇形图**（`1Y / 3Y / 5Y`）、完整网址分享与 MD／CSV／PNG／Print 导出。

---

## 画面预览

*（以下预览图会自动跟随您的 GitHub 深色／浅色外观切换。）*

### 市场情绪与雷达 — CNN 恐惧贪婪、体制分析与快速检视扫描表
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sentiment-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sentiment-light.png">
  <img alt="市场情绪与雷达" src="docs/screenshots/sentiment-dark.png">
</picture>

### 板块轮动图 — 11 大板块 RRG、象限广度与相关性体制差值
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sector-rotation-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sector-rotation-light.png">
  <img alt="板块轮动图" src="docs/screenshots/sector-rotation-dark.png">
</picture>

### 组合风险实验室 — 精确有效前沿、6 因子归因、尾部风控与前向模拟
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/portfolio-risk-lab-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/portfolio-risk-lab-light.png">
  <img alt="组合风险实验室" src="docs/screenshots/portfolio-risk-lab-dark.png">
</picture>

---

## 本地开发与测试

```bash
# 1. 安装 Python 依赖并运行 ETL 测试
pip install -r requirements.txt
python -m pytest data_pipeline/tests -v

# 2. 重新构建最新公开数据快照（可选）
python -m data_pipeline.build_static_data

# 3. 安装前端依赖、运行 Vitest 单元测试与静态导出构建
cd frontend
npm install
npm test
npm run build
```

> **调度提示**：依据 GitHub 规则，公开仓库若连续 60 日没有任何手动 commit 会自动暂停定时工作流，届时可在仓库的 **Actions** 页面点击启用恢复。

---

*免责声明：BetaAtlas 仅使用公开市场数据作研究与教育用途，本网站任何内容均不构成任何投资建议。*
