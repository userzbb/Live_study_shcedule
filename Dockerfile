# ---- 构建阶段 ----
# 国内镜像源（若你的网络可直连 Docker Hub，可改回 node:22-alpine）
FROM docker.m.daocloud.io/library/node:22-alpine AS builder
WORKDIR /app

# pnpm（npm 装最新，不钉版本；与本地保持一致）
# registry 走国内镜像（npmmirror），npmjs 大包下载在国内网络经常超时；能直连的也可改回
RUN npm install -g pnpm && npm config set registry https://registry.npmmirror.com

# 依赖层缓存
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 源码（data/.next 等由 .dockerignore 排除）
COPY . .

# 生产构建（webpack，已在本机验证稳定；node:sqlite 为 Node 内置无需原生依赖）
RUN pnpm build

# ---- 运行阶段 ----
FROM docker.m.daocloud.io/library/node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8854
ENV TZ=Asia/Shanghai

# 时区数据（作息表按本地时间计算）
RUN apk add --no-cache tzdata

# 运行时必需文件
COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/next.config.ts ./
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/node_modules ./node_modules

# 数据目录（宿主机通过 volume 挂载到 ./data）
RUN mkdir -p /app/data

EXPOSE 8854
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "8854"]