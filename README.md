# 行情台

React 和 FastAPI 分开运行的沪深 A 股行情演示。页面提交股票代码，FastAPI 从仓库内固定数据读取报价与 30 个收盘点；页面根据真实 HTTP 响应渲染结果。首页通过现有查询接口加载三张样例行情卡，点击卡片会填入代码并查询。查询后可打开同页个股详情，继续查看当前响应的放大走势、区间最高/最低收盘和最近收盘。数据说明区包含行情时点、字段单位和接口文档链接。

## 本地运行

需要 Node.js 22.12+（22.x 或 24.x）、npm 和 Python 3.12–3.14。以下为 Windows PowerShell 命令。用两个终端从项目根目录开始。

~~~powershell
# 终端 A · 后端
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

~~~powershell
# 终端 B · 前端
cd frontend
npm ci
npm run dev
~~~

默认前端为 [127.0.0.1:5173](http://127.0.0.1:5173/)，后端 Swagger 文档为 [127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)。打开前端，输入 600519，确认贵州茅台、¥1,480.00、+0.85% 和 30 个示例日期的走势图。

如果默认端口已被使用，可把后端启动参数改为 --port 8010，并在启动前端的同一个终端运行下列命令。Vite 会代理 /api、/health 和接口文档。

~~~powershell
$env:MARKET_QUOTE_PROXY_TARGET = 'http://127.0.0.1:8010'
npm run dev -- --port 5180
~~~

## 接口与数据

| 方法 | 地址 | 用途 |
|---|---|---|
| GET | /health | 就绪后返回 {"status":"ok"} |
| GET | /api/v1/quote?symbol=600519 | 查询报价及历史 |
| GET | /docs、/openapi.json | Swagger UI 和接口契约 |

| 样例代码 | 证券 | 规范标识 |
|---|---|---|
| 600519 | 贵州茅台 | SSE:600519 |
| 000001 | 平安银行 | SZSE:000001 |
| 300750 | 宁德时代 | SZSE:300750 |

成功响应包含 symbol、code、exchange、name、currency、source、asOf、quote、history。quote 含 price、change、changePct、open、previousClose、high、low、volumeShares、turnoverCny；history 包含 30 个按日期排序的 {date, close}。价格和成交额用人民币元，成交量用股，changePct 已乘 100。时间显示为北京时间，source 为 MOCK。原始固定数据位于 backend/app/fixtures/quotes.json。

接口接受 NFKC 规范化后的六位代码或 SSE: / SZSE: 前缀格式。非法或缺失参数返回 400，合法但无匹配记录返回 404，行情适配器失败返回 500。错误统一返回 error.code 与 error.message。接入真实行情时实现 QuoteProvider.find 并在 create_app 注入，统一返回 QuoteSnapshot。

## 仓库目录

| 路径 | 职责 |
|---|---|
| frontend/ | 查询、状态处理、行情卡和 Canvas 走势图；包含 Playwright 测试 |
| backend/ | FastAPI、数据校验、固定行情和可替换的数据适配接口 |
| contracts/ | 从 FastAPI 导出的 OpenAPI 快照 |
| docs/ | 本地验收和线上部署说明 |
| deploy/ | Nginx、Supervisor 与容器入口 |
| Dockerfile、render.yaml | 分阶段构建与 Render Blueprint 配置 |

## 测试

在 backend 安装 requirements-dev.txt 后运行 .\.venv\Scripts\python.exe -m pytest。用 .\.venv\Scripts\python.exe -m app.export_openapi 更新接口快照。

在 frontend 运行 npm run build。两个服务启动后，运行 npx playwright install chromium 和 npm run test:e2e。有现成 Edge 的机器可以先设置 $env:PLAYWRIGHT_CHANNEL = 'msedge'。如果前端使用替代端口，再设置 $env:E2E_BASE_URL = 'http://127.0.0.1:5180'。

## 部署

[部署步骤与待完成项](docs/deployment.md)含 Vercel + Render 分开托管，以及 Render 一键部署。项目推送后，将下列按钮模板中的仓库地址替换为真实地址。

~~~markdown
[![部署到 Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/OWNER/REPO)
~~~

[本地验收记录](docs/acceptance.md)

## 视觉参考

界面采用深色背景、细描边、统一网格和高对比价格数字。上涨为绿色，下跌为红色，持平为中性色。报价与走势图在桌面并排，窄屏纵向排列。图中悬停或触摸可读日期和收盘价，也可用左右方向键逐点查看。查询历史保留最近五笔成功查询，支持清空。缺失指标显示「—」，当前 Mock 暂无换手率。[Apple iPhone](https://www.apple.com.cn/iphone/) · [Dribbble 行情界面参考](https://dribbble.com/search/stock-market-dashboard) · [十字线交互参考](https://tradingview.github.io/lightweight-charts/tutorials/customization/crosshair)
