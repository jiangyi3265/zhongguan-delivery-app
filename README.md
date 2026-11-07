# 中关数字产业采购与配送客户端

基于 uni-app 的微信小程序与 H5，支持个人选购、企业采购和配送员任务处理。

## 项目简介

- 游客浏览品牌、商品和零售价，品牌侧栏切换、介绍图轮播及独立 SKU 滚动。
- B/C 客户展示各自商品名称、单位和价格，企业客户审核后进入采购首页。
- 商品详情、规格选择、确认订单、收货资料、位置选点、前置仓选择、优惠券和订单查询。
- 微信身份登录、企业注册资料、用户协议、隐私政策及资料管理。
- 微信支付发起、支付结果查询、配送状态查询和站内消息提醒。
- 配送员工作台、取货、导航、签收照片和签名、异常上报及恢复。
- 企业采购和配送入口根据后台配置控制显示。

## 技术栈

JavaScript、Vue 3.4.21、uni-app、Vite 5.2.8、Sass、微信小程序原生能力及 H5。

DCloud 依赖统一为 `3.0.0-alpha-5020520260824002`，版本由 `package.json` 和 `pnpm-lock.yaml` 固定。本交付使用 Node.js 24、pnpm 11.2.2。

## 关联仓库

| 项目 | 说明 | GitHub |
| --- | --- | --- |
| zhongguan-delivery-backend | 后端服务 | [zhongguan-delivery-backend](https://github.com/jiangyi3265/zhongguan-delivery-backend) |
| zhongguan-delivery-admin | 管理后台 | [zhongguan-delivery-admin](https://github.com/jiangyi3265/zhongguan-delivery-admin) |
| zhongguan-delivery-app | 用户端与配送员端 | [zhongguan-delivery-app](https://github.com/jiangyi3265/zhongguan-delivery-app) |

## 快速启动

```bash
npm install -g pnpm@11.2.2
pnpm install --frozen-lockfile
pnpm dev:h5
```

开发默认 API 为 `http://127.0.0.1:8082/qicai/mobile`。后端服务和初始化说明见关联后端仓库。配置 `VITE_QICAI_API_BASE` 可指定开发 API 地址。

微信开发模式使用现有脚本。

```bash
pnpm dev:mp-weixin
```

将生成的 `dist/dev/mp-weixin` 导入微信开发者工具。真机调试需要可访问的 HTTPS API 地址，及与后端配置一致的小程序 AppID。

## 构建与发布

H5 使用同源 API 代理。

```powershell
$env:VITE_QICAI_API_BASE='/qicai/mobile'
pnpm build:h5
```

部署 `dist/build/h5`，由 Nginx 将 `/qicai/mobile/` 代理到业务后端。

微信生产构建需要显式 HTTPS 地址。

```powershell
$env:VITE_QICAI_API_BASE='https://你的API域名/qicai/mobile'
pnpm build:mp-weixin
```

也可将 `.env.production.example` 复制为 `.env.production.local` 后填写地址。导入 `dist/build/mp-weixin`，核对 `manifest.json` 的 `mp-weixin.appid`，保持 URL 校验开启，配置微信后台的 request、uploadFile、downloadFile 合法域名后上传。微信支付及登录的商户参数、AppSecret 和私钥在后端管理。

## 项目结构

```text
pages/index/        游客及身份分流入口
pages/catalog/      公开商品列表和详情
pages/auth/         登录、企业注册和审核资料
pages/buyer/        采购、订单、前置仓及客户页面
pages/courier/      配送工作台、任务、导航及签收
pages/legal/        协议与隐私管理
components/        品牌货架、客户底栏等共享组件
common/            API、会话、金额、导航和消息逻辑
static/            图标、品牌图和界面资源
scripts/           uni-app 构建入口及源代码回归脚本
manifest.json      平台、AppID、权限和版本配置
pages.json         页面、导航栏和滚动配置
```

## 简历描述示例

参与 uni-app 微信小程序与 H5 多角色客户端开发，实现品牌货架独立滚动、企业登录分流、分端商品展示、下单支付及配送签收流程，并与后台统一同步订单和站内消息。
