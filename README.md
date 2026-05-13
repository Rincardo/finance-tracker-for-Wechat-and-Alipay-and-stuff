# FinTracker — 个人财务追踪器

一个简洁的个人账本 Web App，支持记录收入、支出、订阅，以及导入微信/支付宝账单。

## 功能

- **Dashboard** — 收支趋势图、支出占比饼图、订阅到期提醒
- **收入 / 支出** — 手动记录，按类别分类
- **订阅管理** — 追踪周期性费用，自动计算下次扣款日
- **账单导入** — 支持微信支付 / 支付宝 CSV 和 XLSX 账单，自动识别收支分类

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 19 + TypeScript + Vite 8 |
| 后端 | Node.js + Express |
| 存储 | JSON 文件（无需数据库） |
| 图表 | Recharts |
| 文件解析 | xlsx |

## 本地运行

```bash
# 安装依赖
cd backend && npm install
cd ../frontend && npm install

# 启动（Windows 双击）
start.bat
```

前端：http://localhost:5173  
后端：http://localhost:3001

## 支持的账单格式

- 微信支付账单（`.csv` / `.xlsx`）
- 支付宝账单（`.csv`）
- 通用 CSV / Excel 格式
