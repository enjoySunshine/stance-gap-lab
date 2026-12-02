#!/usr/bin/env node
/*
 * scripts/verify-stance-gap.cjs
 * “七个站位 · 最近一对”页面的同源验收脚本：
 *   1) stance-gap/geometry.js 的全部站位 / 距离 / 连线角色断言（页面使用同一份数据）
 *   2) index.html 的静态页面结构与必须出现的坐标、距离、图元（只连一条短线）
 *   3) 仓库自带 dist/main.cjs（flatten-js）独立复核 21 对距离、最近一对与图面角色
 *   4) 并 / 交 / 差后，旧圆弧面的圆心、半径、面积与旧直边多边形面积保持原样
 *
 * 运行：node scripts/verify-stance-gap.cjs
 * 退出码 0 表示全部通过。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const G = require(path.join(__dirname, '..', 'stance-gap', 'geometry.js'));

let passes = 0;
let failures = 0;

function check(name, condition, detail) {
  if (condition) {
    passes += 1;
    console.log('  PASS  ' + name);
  } else {
    failures += 1;
    console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + detail : ''));
  }
}

function approx(a, b, tol) {
  return Math.abs(a - b) <= (tol == null ? 1e-9 : tol);
}

console.log('\n== 1. 页面同源几何核对（stance-gap/geometry.js）==');
const report = G.evaluateAll();
for (const item of report.checks) {
  check('[' + item.group + '] ' + item.label, item.pass,
    'expected=' + item.expected + '; actual=' + item.actual + (item.detail ? '; ' + item.detail : ''));
}
check('几何核对全部通过（' + report.checks.length + ' 项）', report.allPass && report.failed === 0,
  'count=' + report.checks.length + ', failed=' + report.failed);

console.log('\n== 2. index.html 页面结构与题述口径 ==');
const htmlPath = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const requiredTokens = [
  ['页面标题', '<title>排练站位核对图'],
  ['站位 SVG', 'id="stage-svg"'],
  ['最近一对连线', 'id="nearest-gap"'],
  ['连线长度标注', 'id="gap-length"'],
  ['页角读数', 'id="corner-value"'],
  ['七个站位全部使用 data-role', 'data-role="neutral"'],
  ['实心角色', 'data-role="solid"'],
  ['空心角色', 'data-role="hollow"'],
  ['短线角色', 'data-role="nearest-link"'],
  ['西南角站位', 'data-math-x="0" data-math-y="0"'],
  ['往东站位', 'data-math-x="6" data-math-y="1"'],
  ['北边站位 (1,5)', 'data-math-x="1" data-math-y="5"'],
  ['北边站位 (7,6)', 'data-math-x="7" data-math-y="6"'],
  ['挤着的一对 (3,3)', 'data-math-x="3" data-math-y="3"'],
  ['挤着的一对 (3.4,3.2)', 'data-math-x="3.4" data-math-y="3.2"'],
  ['再往东北 (8,2)', 'data-math-x="8" data-math-y="2"'],
  ['最近距离 0.4472', '0.4472'],
  ['第二近距离 2.2361', '2.2361'],
  ['(1,5) 到 (3,3) 距离 2.8284', '2.8284'],
  ['短线长度数据', 'data-length="0.4472"'],
  ['短线两端数据', 'data-from="3,3" data-to="3.4,3.2"'],
  ['同源几何模块', 'stance-gap/geometry.js'],
  ['仓库 UMD 独立复核', 'dist/main.umd.js']
];
for (const [name, token] of requiredTokens) {
  check('HTML 含 ' + name, html.indexOf(token) >= 0, 'missing: ' + token);
}

check('页面不依赖外部 CDN/http 资源',
  !/https?:\/\/(?!www\.w3\.org\/2000\/svg)[^\s"']+/.test(html.replace(/https?:\/\/www\.w3\.org\/2000\/svg/g, '')),
  'found remote URL');
check('SVG 声明 xmlns', /<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(html));

const lineTags = (html.match(/<line\b/g) || []).length;
check('页面里 <line> 元素只出现一次（短线只出现一次）', lineTags === 1, 'line tags=' + lineTags);

// 角色计数只看 SVG 图元本身（页面脚本里也会出现选择器字符串，不计入）
const svgMarkup = (html.match(/<svg[^>]*id="stage-svg"[\s\S]*?<\/svg>/) || [''])[0];
const roleSolid = (svgMarkup.match(/class="stance solid"/g) || []).length;
const roleHollow = (svgMarkup.match(/class="stance hollow"/g) || []).length;
const roleNeutral = (svgMarkup.match(/class="stance neutral"/g) || []).length;
const roleLink = (svgMarkup.match(/class="gap-link"/g) || []).length;
check('页面里恰好两个实心站位', roleSolid === 2, 'solid=' + roleSolid);
check('页面里恰好两个空心站位', roleHollow === 2, 'hollow=' + roleHollow);
check('页面里恰好三个普通站位', roleNeutral === 3, 'neutral=' + roleNeutral);
check('SVG 图元里连线只有一条', roleLink === 1, 'gap-link=' + roleLink);
check('七个站位都画在图里', roleSolid + roleHollow + roleNeutral === 7,
  'total=' + (roleSolid + roleHollow + roleNeutral));

// 只导出主图 SVG 快照，便于无浏览器环境做结构检查或人工查看。
const snapDir = '/tmp/stance-gap-check';
fs.mkdirSync(snapDir, { recursive: true });
const svgMatch = html.match(/<svg[^>]*id="stage-svg"[\s\S]*?<\/svg>/);
if (svgMatch) fs.writeFileSync(path.join(snapDir, 'stage.svg'), svgMatch[0]);
check('已导出 SVG 快照到 ' + snapDir, !!svgMatch);

console.log('\n== 3. 仓库 flatten-js dist/main.cjs 独立复核 ==');
let FL;
try {
  FL = require(path.join(__dirname, '..', 'dist', 'main.cjs'));
  check('dist/main.cjs 可加载并导出 Point/Polygon/BooleanOperations',
    !!FL.Point && !!FL.Polygon && !!FL.BooleanOperations.unify);
} catch (error) {
  check('dist/main.cjs 可加载', false, error.message);
  finish();
}

const libPoints = G.STANCES.map((s) => new FL.Point(s.point[0], s.point[1]));
const libPairs = [];
for (let i = 0; i < libPoints.length; i++) {
  for (let j = i + 1; j < libPoints.length; j++) {
    const d = libPoints[i].distanceTo(libPoints[j])[0];
    libPairs.push({ i: i, j: j, d: d, rounded: d.toFixed(4) });
  }
}
libPairs.sort((a, b) => a.d - b.d);
check('库计算 21 对距离，最近一对序号为打包两点 (index 4,5)',
  libPairs.length === 21 && libPairs[0].i === 4 && libPairs[0].j === 5,
  'pairs=' + libPairs.length + ', nearest=' + libPairs[0].i + '-' + libPairs[0].j);
check('库计算最近距离 = 0.447213…（四位 0.4472）',
  approx(libPairs[0].d, Math.sqrt(0.4 * 0.4 + 0.2 * 0.2), 1e-12) && libPairs[0].rounded === '0.4472',
  'd=' + libPairs[0].d);
check('库计算第二近 (6,1)-(8,2) = 2.236067…（四位 2.2361）',
  approx(libPairs[1].d, Math.sqrt(5), 1e-12) && libPairs[1].rounded === '2.2361',
  'second=' + libPairs[1].d);
check('库计算 (1,5)-(3,3) = 2.828427…（四位 2.8284）',
  libPairs[2].rounded === '2.8284',
  'third=' + libPairs[2].d);
check('第二近比最近长过 2 倍以上，最近一对不会被旁边的脚混淆',
  libPairs[1].d > 2 * libPairs[0].d,
  libPairs[1].d + ' > 2 × ' + libPairs[0].d);
check('21 对里只有一对的四位小数是 0.4472',
  libPairs.filter((p) => p.rounded === '0.4472').length === 1,
  'count=' + libPairs.filter((p) => p.rounded === '0.4472').length);
check('(0,0) 到 (3,3) = 4.242640…，不参与最近一对',
  libPairs.some((p) => p.i === 0 && p.j === 4 && p.rounded === '4.2426'),
  'entry=' + libPoints[0].distanceTo(libPoints[4])[0]);

console.log('\n== 4. 图面角色（点、实心、空心、短线端点）==');
const solidStances = G.STANCES.filter((s) => s.role === 'solid');
const hollowStances = G.STANCES.filter((s) => s.role === 'hollow');
const neutralStances = G.STANCES.filter((s) => s.role === 'neutral');
check('实心站位只有 (3,3) 与 (3.4,3.2)', solidStances.length === 2 &&
  solidStances[0].point.join(',') === '3,3' && solidStances[1].point.join(',') === '3.4,3.2',
  solidStances.map((s) => s.point.join(',')).join(' / '));
check('空心站位只有 (6,1) 与 (8,2)', hollowStances.length === 2 &&
  hollowStances[0].point.join(',') === '6,1' && hollowStances[1].point.join(',') === '8,2',
  hollowStances.map((s) => s.point.join(',')).join(' / '));
check('其余三个站位留着，不当作最近一对', neutralStances.length === 3,
  neutralStances.map((s) => s.point.join(',')).join(' / '));
check('短线的两端就是两个实心点', G.NEAREST_IDS.join(',') === 'packed-a,packed-b' &&
  solidStances.map((s) => s.id).join(',') === 'packed-a,packed-b');
check('空心两点之间不是最短的一对',
  G.pairOf('east-near', 'east-far').distance > G.pairOf('packed-a', 'packed-b').distance + 1,
  G.pairOf('east-near', 'east-far').rounded + ' > ' + G.pairOf('packed-a', 'packed-b').rounded);

console.log('\n== 5. 并 / 交 / 差与旧面不变量 ==');
const oldArc = new FL.Polygon();
oldArc.addFace([FL.circle(new FL.Point(-3, -3), 1.5).toArc(FL.CW)]);
const oldRect = new FL.Polygon([
  new FL.Point(-5, -5), new FL.Point(-1, -5),
  new FL.Point(-1, -1), new FL.Point(-5, -1)
]);
const arcFaceBefore = [...oldArc.faces][0].first.shape;
const arcAreaBefore = oldArc.area();
const arcCenterBefore = { x: arcFaceBefore.center.x, y: arcFaceBefore.center.y };
const arcRadiusBefore = arcFaceBefore.r;
const rectAreaBefore = oldRect.area();

check('旧圆弧面面积记录 = 2.25π', approx(arcAreaBefore, 2.25 * Math.PI, 1e-12) && arcAreaBefore.toFixed(4) === '7.0686',
  'area=' + arcAreaBefore);
check('旧圆弧面圆心 = (-3,-3)、半径 = 1.5',
  arcCenterBefore.x === -3 && arcCenterBefore.y === -3 && approx(arcRadiusBefore, 1.5, 1e-12),
  'center=(' + arcCenterBefore.x + ',' + arcCenterBefore.y + '), r=' + arcRadiusBefore);
check('旧直边多边形面积记录 = 16', approx(rectAreaBefore, 16, 1e-12) && rectAreaBefore.toFixed(4) === '16.0000',
  'area=' + rectAreaBefore);

const unioned = FL.BooleanOperations.unify(oldArc, oldRect);
const intersected = FL.BooleanOperations.intersect(oldArc, oldRect);
const subtracted = FL.BooleanOperations.subtract(oldArc, oldRect);
check('旧圆弧面 ∪ 矩形面积 = 16', approx(unioned.area(), 16, 1e-8), 'area=' + unioned.area());
check('旧圆弧面 ∩ 矩形面积 = 2.25π', approx(intersected.area(), 2.25 * Math.PI, 1e-8), 'area=' + intersected.area());
check('旧圆弧面 − 矩形面积 = 0（圆在矩形内）', approx(subtracted.area(), 0, 1e-8), 'area=' + subtracted.area());

const arcFaceAfter = [...oldArc.faces][0].first.shape;
check('并/交/差后旧圆弧面面积仍是记录里的 2.25π',
  approx(oldArc.area(), arcAreaBefore, 1e-12) && oldArc.area().toFixed(4) === '7.0686',
  'before=' + arcAreaBefore + ', after=' + oldArc.area());
check('并/交/差后旧圆弧面圆心仍是 (-3,-3)',
  arcFaceAfter.center.x === arcCenterBefore.x && arcFaceAfter.center.y === arcCenterBefore.y &&
  arcFaceAfter.center.x === -3 && arcFaceAfter.center.y === -3,
  'center=(' + arcFaceAfter.center.x + ',' + arcFaceAfter.center.y + ')');
check('并/交/差后旧圆弧面半径仍是 1.5',
  approx(arcFaceAfter.r, arcRadiusBefore, 1e-12) && approx(arcFaceAfter.r, 1.5, 1e-12),
  'r=' + arcFaceAfter.r);
check('并/交/差后旧直边多边形面积仍为 16',
  approx(oldRect.area(), rectAreaBefore, 1e-12) && oldRect.area().toFixed(4) === '16.0000',
  'area=' + oldRect.area());

let umd;
try {
  umd = require(path.join(__dirname, '..', 'dist', 'main.umd.js'));
  check('浏览器 UMD 构建可加载并导出 Polygon', !!umd.Polygon && !!umd.BooleanOperations);
} catch (error) {
  check('浏览器 UMD 构建可加载', false, error.message);
}

function finish() {
  console.log('\n========================================');
  console.log('通过 ' + passes + ' 项，失败 ' + failures + ' 项。');
  if (failures > 0) {
    console.log('结果：FAIL');
    process.exitCode = 1;
  } else {
    console.log('结果：ALL STANCE-GAP CHECKS PASSED');
  }
}
finish();
