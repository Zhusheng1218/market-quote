# 部署

## Vercel 前端 + Render 后端

1. 将本地 Git 仓库推送到课程评审可以读取的远程仓库。
2. 在 Render 导入仓库并创建 Free Web Service。根目录选 backend，构建执行 pip install -r requirements.txt，启动命令如下。健康检查路径使用 /health。选择一个经验证的 Python 3.12–3.14 全版本并与验收记录保持一致。
3. 在 Vercel 导入同一个仓库。根目录选 frontend，框架选 Vite，安装用 npm ci，构建用 npm run build，输出目录选 dist，设置生产环境变量 VITE_API_BASE_URL=https://实际后端.onrender.com。
4. 将正式前端来源填入 Render 的 CORS_ORIGINS，例如 https://实际前端.vercel.app。变量为逗号分隔的来源列表，包含协议和域名，不含路径或末尾斜杠。更新后等待后端服务加载新环境。
5. 无痕访问 Vercel 正式链接，查询 600519 并确认 API 返回 200，查询 999999 并确认返回 404 且页面显示未找到。检查浏览器网络面板。向课程提交源码仓库及线上应用链接。

~~~sh
uvicorn app.main:app --host 0.0.0.0 --port $PORT
~~~

VITE_API_BASE_URL 属于前端构建期变量，更新后重新构建。Render Free 服务空闲后会休眠，演示前可请求 /health，待其返回 200 后开始查询。[Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Render FastAPI](https://render.com/docs/deploy-fastapi) · [Render 免费实例](https://render.com/docs/free)

## Render 一键部署

Dockerfile 以独立步骤构建 Vite 前端和 FastAPI 后端，Supervisor 同时启动 Nginx 和 Uvicorn。Nginx 从同一 HTTPS 域名服务页面，并将 /api/、/health 与接口文档代理给内部 Uvicorn。此方式的前端使用相对路径。

先在装有 Docker 的机器验证镜像，再推送仓库并填写 README 的部署按钮。首次点击后，由操作者授权仓库并确认 Render 免费资源。平台部署完成后，用同样的 200、404 和无痕查询用例验收并记录 Git SHA。

~~~sh
docker build -t market-quote .
docker run --rm -p 10000:10000 market-quote
# 另开终端
curl -fsS http://127.0.0.1:10000/health
curl -fsS 'http://127.0.0.1:10000/api/v1/quote?symbol=600519'
~~~

[Render 部署按钮](https://render.com/docs/deploy-to-render) · [Blueprint 字段](https://render.com/docs/blueprint-spec)

## 尚待完成

- 推送远程仓库并填入实际仓库链接。
- 在 Docker 环境构建并运行镜像，使用正式仓库地址验证 Render Blueprint。
- 创建 Vercel 与 Render 服务，填写正式环境变量并完成线上回归。
- 在 README 记录正式前端 URL、仓库 URL 与验收提交。
