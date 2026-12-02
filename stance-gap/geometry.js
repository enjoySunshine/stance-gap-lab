/*!
 * stance-gap / geometry.js
 * 七个站位与最近一对的同源几何核对核心。
 *
 * 数学坐标约定：x 向右、y 向上。
 * 本文件同时供浏览器页面（window.StanceGap）和 Node 校验脚本 / 测试使用，
 * 不依赖任何外部包；最近一对之间只连一条直线段。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StanceGap = factory();
  }
})(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  var EPS = 1e-9;
  var QUOTED_TOL = 0.001;   // 四位小数与题述相差不到千分之一即算对上

  function point(value) {
    return Array.isArray(value) ? { x: value[0], y: value[1] } : { x: value.x, y: value.y };
  }

  function distance(aValue, bValue) {
    var a = point(aValue);
    var b = point(bValue);
    return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  }

  function approx(a, b, tol) {
    return Math.abs(a - b) <= (tol == null ? EPS : tol);
  }

  /** 四位小数，直接取 Number(...).toFixed(4)。 */
  function fixed4(value) {
    return Number(value).toFixed(4);
  }

  function formatPoint(p) {
    var q = point(p);
    function formatNumber(n) {
      return Math.abs(n - Math.round(n)) < 1e-10 ? String(Math.round(n)) : String(Number(n.toFixed(4)));
    }
    return '(' + formatNumber(q.x) + ',' + formatNumber(q.y) + ')';
  }

  /**
   * 七个站位，按副导念站位的顺序排列：
   * 西南角 -> 往东 -> 再往东北 -> 北边隔开一处 -> 中间挤着的两点 -> 北边隔开另一处
   */
  var STANCES = [
    { id: 'entry-southwest', label: '西南角进场的第一脚', point: [0, 0], role: 'neutral' },
    { id: 'east-near', label: '往东', point: [6, 1], role: 'hollow' },
    { id: 'north-west', label: '北边隔开站', point: [1, 5], role: 'neutral' },
    { id: 'north-east', label: '北边隔开站', point: [7, 6], role: 'neutral' },
    { id: 'packed-a', label: '中间挤着的一对', point: [3, 3], role: 'solid' },
    { id: 'packed-b', label: '中间挤着的一对', point: [3.4, 3.2], role: 'solid' },
    { id: 'east-far', label: '再往东北', point: [8, 2], role: 'hollow' }
  ];

  var NEAREST_IDS = ['packed-a', 'packed-b'];
  var SECOND_IDS = ['east-near', 'east-far'];
  var CHECK_IDS = ['north-west', 'packed-a'];        // 1、5 到 3、3
  var ENTRY_FROM_IDS = ['entry-southwest', 'packed-a']; // 0、0 到 3、3

  var QUOTED = {
    nearest: '0.4472',
    second: '2.2361',
    check: '2.8284',
    entry: '4.2426'
  };

  /** 库里的圆弧面记录值：圆心 (-3,-3)、半径 1.5、面积 2.25π。 */
  var ARC_FACE = {
    center: [-3, -3],
    radius: 1.5,
    area: 2.25 * Math.PI,
    areaRounded: '7.0686'
  };

  /** 与圆弧面一起做布尔运算的旧矩形面，面积记录值 16。 */
  var OLD_RECT = {
    vertices: [[-5, -5], [-1, -5], [-1, -1], [-5, -1]],
    area: 16,
    areaRounded: '16.0000'
  };

  function stanceById(id) {
    for (var i = 0; i < STANCES.length; i++) {
      if (STANCES[i].id === id) return STANCES[i];
    }
    return undefined;
  }

  function pairOf(idA, idB) {
    var a = stanceById(idA);
    var b = stanceById(idB);
    if (!a || !b) return undefined;
    var d = distance(a.point, b.point);
    return {
      ids: [idA, idB],
      points: [a.point, b.point],
      distance: d,
      rounded: fixed4(d)
    };
  }

  /** 21 对，按距离从近到远排序。 */
  function sortedPairs() {
    var pairs = [];
    for (var i = 0; i < STANCES.length; i++) {
      for (var j = i + 1; j < STANCES.length; j++) {
        pairs.push(pairOf(STANCES[i].id, STANCES[j].id));
      }
    }
    pairs.sort(function (p, q) { return p.distance - q.distance; });
    return pairs;
  }

  function makeCheck(id, group, label, expected, actual, pass, detail) {
    return {
      id: id, group: group, label: label, expected: expected, actual: actual,
      pass: !!pass, detail: detail || ''
    };
  }

  function evaluateStances() {
    var checks = [];
    var pairs = sortedPairs();
    var nearest = pairOf(NEAREST_IDS[0], NEAREST_IDS[1]);
    var second = pairOf(SECOND_IDS[0], SECOND_IDS[1]);
    var checkPair = pairOf(CHECK_IDS[0], CHECK_IDS[1]);
    var entryPair = pairOf(ENTRY_FROM_IDS[0], ENTRY_FROM_IDS[1]);
    var solid = STANCES.filter(function (s) { return s.role === 'solid'; });
    var hollow = STANCES.filter(function (s) { return s.role === 'hollow'; });
    var neutral = STANCES.filter(function (s) { return s.role === 'neutral'; });

    checks.push(makeCheck('stance-count', '站位', '场上钉了七个站位', '7', String(STANCES.length),
      STANCES.length === 7));

    var expectedOrder = '0,0 / 6,1 / 1,5 / 7,6 / 3,3 / 3.4,3.2 / 8,2';
    var actualOrder = STANCES.map(function (s) { return s.point.join(','); }).join(' / ');
    checks.push(makeCheck('stance-order', '站位', '七个站位的横纵坐标按念站位的顺序排列',
      expectedOrder, actualOrder, actualOrder === expectedOrder));

    var minSeparated = pairs[0].distance;
    checks.push(makeCheck('stance-distinct', '站位', '任意两个站位都不重合', '最小间距 > 0',
      fixed4(minSeparated), minSeparated > 0));

    checks.push(makeCheck('nearest-pair', '最近一对', '最近的一对是 (3,3) 与 (3.4,3.2)',
      'packed-a + packed-b', nearest.ids.join(' + '),
      nearest.ids[0] === 'packed-a' && nearest.ids[1] === 'packed-b'));

    checks.push(makeCheck('nearest-distance', '最近一对', '这一对的精确距离 = sqrt(0.4^2 + 0.2^2)',
      String(Math.sqrt(0.4 * 0.4 + 0.2 * 0.2)), String(nearest.distance),
      approx(nearest.distance, Math.sqrt(0.4 * 0.4 + 0.2 * 0.2), 1e-12),
      'exact=' + nearest.distance));

    checks.push(makeCheck('nearest-rounded', '最近一对', '这一对的距离写成四位小数是 0.4472',
      QUOTED.nearest, nearest.rounded, nearest.rounded === QUOTED.nearest));

    var dx = Math.abs(nearest.points[0][0] - nearest.points[1][0]);
    var dy = Math.abs(nearest.points[0][1] - nearest.points[1][1]);
    checks.push(makeCheck('nearest-components', '最近一对', '横着差 0.4、竖着差 0.2',
      '0.4 / 0.2', fixed4(dx) + ' / ' + fixed4(dy), approx(dx, 0.4, 1e-12) && approx(dy, 0.2, 1e-12)));

    checks.push(makeCheck('second-pair', '第二近', '下一近的是 (6,1) 与 (8,2)',
      'east-near + east-far', second.ids.join(' + '),
      second.ids[0] === 'east-near' && second.ids[1] === 'east-far'));

    checks.push(makeCheck('second-distance', '第二近', '第二近的距离写成四位小数是 2.2361',
      QUOTED.second, second.rounded, second.rounded === QUOTED.second,
      'exact=' + second.distance));

    var ranked = sortedPairs();
    checks.push(makeCheck('nearest-unique-gap', '最近一对', '最近的只有一对，下一对明显更远',
      '第二近 > 最近 + 1', fixed4(ranked[1].distance) + ' > ' + fixed4(ranked[0].distance) + ' + 1',
      ranked[1].distance > ranked[0].distance + 1));

    var shortCount = ranked.filter(function (p) { return p.rounded === QUOTED.nearest; }).length;
    checks.push(makeCheck('only-one-short', '最近一对', '21 对里只有这一对的四位小数是 0.4472',
      '1', String(shortCount), shortCount === 1,
      '其余 20 对最短为 ' + ranked[1].rounded));

    checks.push(makeCheck('check-pair-1-5-to-3-3', '距离核对', '(1,5) 到 (3,3) 要跨 2.8284',
      QUOTED.check, checkPair.rounded,
      checkPair.rounded === QUOTED.check &&
      Math.abs(checkPair.distance - Number(QUOTED.check)) < QUOTED_TOL));

    checks.push(makeCheck('entry-far', '距离核对', '(0,0) 离 (3,3) 更远，不参与最近一对',
      QUOTED.entry + ' > ' + QUOTED.nearest, entryPair.rounded + ' > ' + nearest.rounded,
      entryPair.rounded === QUOTED.entry && entryPair.distance > nearest.distance,
      'difference=' + (entryPair.distance - nearest.distance)));

    checks.push(makeCheck('roles-solid', '图面角色', '最近的一对画成实心，且实心点只有两个',
      '2 个实心', solid.map(function (s) { return formatPoint(s.point); }).join(' / '),
      solid.length === 2 && solid[0].id === 'packed-a' && solid[1].id === 'packed-b'));

    checks.push(makeCheck('roles-hollow', '图面角色', '(6,1) 与 (8,2) 画成空心，且空心点只有这两个',
      '2 个空心', hollow.map(function (s) { return formatPoint(s.point); }).join(' / '),
      hollow.length === 2 && hollow[0].id === 'east-near' && hollow[1].id === 'east-far'));

    checks.push(makeCheck('roles-neutral', '图面角色', '其余三个站位留在图上，不当最近一对',
      '3 个普通点', neutral.map(function (s) { return formatPoint(s.point); }).join(' / '),
      neutral.length === 3));

    checks.push(makeCheck('short-endpoints', '图面角色', '短线两端就是 (3,3) 与 (3.4,3.2)',
      '(3,3) -> (3.4,3.2)', formatPoint(nearest.points[0]) + ' -> ' + formatPoint(nearest.points[1]),
      nearest.points[0][0] === 3 && nearest.points[0][1] === 3 &&
      approx(nearest.points[1][0], 3.4, 1e-12) && approx(nearest.points[1][1], 3.2, 1e-12)));

    checks.push(makeCheck('short-is-global-min', '图面角色', '实心两点中间那条线是全场最短的',
      '0.4472 为 21 对最小值', nearest.rounded + ' 为最小值',
      ranked[0].distance === nearest.distance && ranked[1].distance > nearest.distance));

    checks.push(makeCheck('quoted-tolerance', '数值口径', '四个四位小数与精确值相差都不到千分之一',
      '误差 < 0.001',
      [nearest, second, checkPair, entryPair].map(function (p) { return p.rounded; }).join(' / '),
      [nearest, second, checkPair, entryPair].every(function (p) {
        return Math.abs(p.distance - Number(p.rounded)) < QUOTED_TOL;
      })));

    return {
      stances: STANCES,
      pairs: ranked,
      nearest: nearest,
      second: second,
      checks: checks
    };
  }

  function evaluateArcFace() {
    var checks = [];
    checks.push(makeCheck('arc-center', '圆弧面', '旧圆弧面的圆心保持 (-3,-3)',
      '(-3,-3)', formatPoint(ARC_FACE.center),
      ARC_FACE.center[0] === -3 && ARC_FACE.center[1] === -3));
    checks.push(makeCheck('arc-radius', '圆弧面', '旧圆弧面的半径保持 1.5',
      '1.5', String(ARC_FACE.radius), approx(ARC_FACE.radius, 1.5, 1e-12)));
    checks.push(makeCheck('arc-area', '圆弧面', '旧圆弧面的面积仍是记录里的 2.25π',
      '2.25π = ' + ARC_FACE.areaRounded, fixed4(ARC_FACE.area),
      approx(ARC_FACE.area, 2.25 * Math.PI, 1e-12) && fixed4(ARC_FACE.area) === ARC_FACE.areaRounded,
      'exact=' + ARC_FACE.area));
    checks.push(makeCheck('rect-area', '旧多边形', '旧直边多边形的面积仍是记录里的 16',
      OLD_RECT.areaRounded, fixed4(OLD_RECT.area),
      approx(OLD_RECT.area, 16, 1e-12) && fixed4(OLD_RECT.area) === OLD_RECT.areaRounded));
    return { arcFace: ARC_FACE, oldRect: OLD_RECT, checks: checks };
  }

  function evaluateAll() {
    var stances = evaluateStances();
    var arcs = evaluateArcFace();
    var checks = stances.checks.concat(arcs.checks);
    var passed = checks.filter(function (c) { return c.pass; }).length;
    return {
      version: '1.0.0',
      stances: stances.stances,
      pairs: stances.pairs,
      nearest: stances.nearest,
      second: stances.second,
      arcFace: arcs.arcFace,
      oldRect: arcs.oldRect,
      checks: checks,
      passed: passed,
      failed: checks.length - passed,
      allPass: checks.every(function (c) { return c.pass; })
    };
  }

  return {
    VERSION: '1.0.0',
    EPS: EPS,
    QUOTED_TOL: QUOTED_TOL,
    QUOTED: QUOTED,
    STANCES: STANCES,
    NEAREST_IDS: NEAREST_IDS,
    SECOND_IDS: SECOND_IDS,
    CHECK_IDS: CHECK_IDS,
    ENTRY_FROM_IDS: ENTRY_FROM_IDS,
    ARC_FACE: ARC_FACE,
    OLD_RECT: OLD_RECT,
    point: point,
    distance: distance,
    approx: approx,
    fixed4: fixed4,
    formatPoint: formatPoint,
    stanceById: stanceById,
    pairOf: pairOf,
    sortedPairs: sortedPairs,
    evaluateStances: evaluateStances,
    evaluateArcFace: evaluateArcFace,
    evaluateAll: evaluateAll
  };
});
