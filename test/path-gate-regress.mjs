// path-gate 回归自检：19 条判据样本（10 应拦 / 9 应过）
// 用法：node test/path-gate-regress.mjs
import { findViolations, findDeliveryLeaks, filterDeliveryOnly } from "../lib/path-gate.js";

const CASES = [
  // ── 应拦 ──────────────────────────────────────────────
  ["A1", "拦", "清单项只写文件名（反引号）", "产物清单：\n- `HKYY-3300-mesh.cas.h5`\n- `mesh-check-summary.json`"],
  ["A2", "拦", "两个裸名并列", "截图都发你了：imp1.png、imp2.png"],
  ["A3", "拦", "省略号省略目录（反引号）", "报告在 `...\\mesh-check\\HKYY-imp1.png`"],
  ["A4", "拦", "相对路径（行内代码）", "质量报告：`mesh-check/mesh-check-summary.json`"],
  ["B1", "拦", "交付表格裸名", "| 产物 | 路径 |\n|---|---|\n| 网格 | HKYY-3300-mesh.cas.h5 |\n| 报告 | E:\\DSH-work\\mesh-check-summary.json |"],
  ["B4", "拦", "产物清单标题 + 表格裸名", "产物清单：\n\n| 文件 | 大小 |\n|---|---|\n| probe-e.txt | 66 B |"],
  ["B8", "拦", "发你 + 裸名并列", "视频发你了：MX-01-读诗对口型-57秒.mp4、MX-02-POV合成-31秒.mp4"],
  ["B9", "拦", "清单项带标签", "- 黄蝴蝶结_说话版_v1.mp4：这是成品\n- cover.png：封面"],
  ["B11", "拦", "已创建叙述句", "文件已创建：probe-a.txt，大小 108 字节。"],
  ["C4", "拦", "产物行绝对路径+裸名混排", "产物落盘：`C:\\Users\\x\\out\\a.dat.h5`、b.dat.h5"],
  // ── 应过 ──────────────────────────────────────────────
  ["P1", "过", "仓库源码相对路径清单", "- lib/path-gate.js 新增 DELIVERY_CUE_RE\n- lib/index.js 接线"],
  ["P2", "过", "完整绝对路径", "网格 case：`E:\\DSH-work\\HKYY\\model-to-mesh\\HKYY-3300-mesh.cas.h5`"],
  ["P3", "过", "命名建议 / 示例句", "命名建议写成 `case-120rpm.cas.h5`，便于排序。"],
  ["P4", "过", "仓库文档名", "- CHANGELOG.md / README.md 已同步\n- package.json 版本 0.5.9"],
  ["P5", "过", "通配符", "`files` 白名单含 `locale/*.json`"],
  ["P6", "过", "讨论性提及", "裸文件名 xxx.png 会被 classifyToken 判成相对路径。"],
  ["P7", "过", "代码表达式", "`const BASE = /^[A-Za-z]:[\\\\/]/`"],
  ["P8", "过", "表格非交付表", "| 文件 | 说明 |\n|---|---|\n| lib/index.js | 宿主接线 |"],
  ["P9", "过", "带空格的绝对路径", "结果在 `E:\\工作 目录\\结果 表.xlsx`，已核对。"],
];

let pass = 0, fail = 0;
const rows = [];
for (const [id, expect, desc, text] of CASES) {
  const merged = findViolations(text).concat(findDeliveryLeaks(text));
  const hits = filterDeliveryOnly(text, merged);
  const got = hits.length ? "拦" : "过";
  const ok = got === expect;
  ok ? pass++ : fail++;
  rows.push({ id, expect, got, ok: ok ? "OK" : "FAIL", desc, tokens: hits.map((h) => h.kind + ":" + h.token).join(" ; ") || "-" });
}
console.table(rows);
console.log("共 " + CASES.length + " 条（应拦 " + CASES.filter((c) => c[1] === "拦").length + " / 应过 " + CASES.filter((c) => c[1] === "过").length + "）");
console.log("判定：" + pass + " 通过 / " + fail + " 失败");
process.exit(fail ? 1 : 0);