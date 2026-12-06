[English](README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

# BetaAtlas

[![CI](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml)
[![Daily Market Data Update](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml)

**在线网站：** https://solis925.github.io/beta-atlas/

**BetaAtlas** 是一个开源、纯静态架构的公开美股数据分析平台，整合 **CNN 恐惧与贪婪指数（Fear & Greed）** 及其 7 大底层驱动因子、**11 大板块相对轮动图（RRG）**、跨资产相关性体制对比，以及在浏览器端即时计算的 **投资组合风险与压力测试实验室**。

网页界面支持 **繁体中文（默认）**、**简体中文** 与 **英文** 实时切换。

---

## 系统架构

```mermaid
flowchart LR
    A["GitHub Actions 定时调度<br/>(美股交易日 UTC 22:30)"] --> B["Python ETL 数据管线<br/>CNN Fear & Greed + yfinance (48 只标的)"]
    B --> C["指标计算与契约校验<br/>RRG · Z-Score · RSI · 相关性 · 情绪统计"]
    C --> D["静态 JSON 快照<br/>frontend/public/data/*.json"]
    D -->|数据变动即触发 workflow_call| E["Next.js 15 静态导出<br/>output: export + .nojekyll"]
    E --> F["GitHub Pages CDN<br/>solis925.github.io/beta-atlas/"]
    F --> G["浏览器端风险计算引擎 (TypeScript)<br/>VaR/CVaR · 风险贡献 · 危机压力测试 · 有效前沿"]
```

### 核心设计特点
- **无后端瓶颈的静态架构**：所有外部行情（CNN 情绪数据及 48 只公开 ETF 与蓝筹股近 20 年日线数据）在每个美股交易日收盘后由 GitHub Actions 统一抓取校验并输出静态 JSON（未压缩约 1.7 MB，Gzip 后约 550 KB），无服务器冷启动或高并发限流问题。
- **按需懒加载（Lazy Loading）**：进站首屏仅加载约 65 KB 情绪与板块快照；20 年完整价格矩阵（`universe_prices.json`）仅在切换至“组合风险实验室”时才加载，并在用户浏览器内完成全部计算。
- **上游异常降级保护**：若 CNN 接口暂时受限或超时，爬虫会自动进行指数退避重试并安全回退至前一日有效快照（`meta.cnn_status = "fallback_cached"`），同时长期增量归档累积历史情绪序列。

---

## 核心模块

1. **市场情绪与雷达（Sentiment & Radar）**
   - CNN Fear & Greed 半圆仪表盘（`0–100`）、历史基准对比（昨收 / 1 周 / 1 月 / 1 年）、增量归档走势图及 7 大底层驱动因子拆解。
   - **无前视偏差情绪体制统计**：严格区分“滞后一日（`t-1`）条件回报”与“同日描述性统计”，观察不同恐慌/贪婪区间下 `SPY`、`QQQ`、`TLT`、`GLD` 的表现。
   - **公开市场异动扫描表**：支持分类筛选与字段排序，追踪 48 只公开标的之 1D/5D/20D 涨跌、RSI(14)、20 日量能 Z-Score 异动及距 52 周高点距离。

2. **板块轮动图（Sector Rotation）**
   - **交互式 11 大板块 RRG 轮动图**：以 `SPY` 为基准计算周线标准化 `RS-Ratio` 与 `RS-Momentum`（领先 / 转弱 / 落后 / 改善 四象限），支持切换 `4W / 8W / 12W / 26W` 尾巴长度、时间轴回放滑块及点击查看近 60 日相对走势。
   - **跨资产相关性体制矩阵**：一键切换对比 `近 60 日`、`20 年全期（2006 至今）` 及 `高恐慌期（VIX > 25）` 下 `SPY`、`QQQ`、`TLT`、`GLD`、`USO`、`^VIX` 的相关系数变化。

3. **组合风险实验室（Portfolio Risk Lab）**
   - **浏览器端即时分析**：支持每月固定权重再平衡与买入持有漂移对比、累计净值与水下回撤曲线、CAGR、波动率、Sharpe / Sortino / Calmar、历史与参数法 VaR / CVaR（95% / 99%）、跟踪误差、信息比率、滚动 1Y/3Y 胜率及月度回报年历。
   - **资金权重 vs 风险贡献拆解**：以协方差矩阵计算各资产边际波动贡献比例（$RC_i\% = w_i (\Sigma w)_i / w^\top \Sigma w$，总和恒等 `100%`）。
   - **严格缺历史处理契约（Missing History Contract）**：在 `2008 金融危机`、`2020 疫情冲击`、`2022 加息熊市` 等压力测试窗口检查每只标的 `first_date`；较晚上市标的（例如 `XLRE` 于 `2015-10` 上市）会被明确剔除并显示覆盖权重警告，对当时已上市资产重新归一化计算。
   - **蒙特卡洛有效前沿与网址分享**：固定随机种子 Dirichlet 模拟 2,400+ 组配置并支持一键应用最大夏普权重，支持 `?assets=SPY:60,IEF:40` 无状态网址分享及导出 Markdown 报告。

---

## 画面预览

### 板块轮动图与跨资产相关性体制
![板块轮动图](docs/screenshots/sector-rotation.png)

### 组合风险实验室与蒙特卡洛有效前沿
![组合风险实验室](docs/screenshots/portfolio-risk-lab.png)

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
