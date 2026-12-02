/**
 * Acceptance tests for the stance-gap-lab story:
 * seven stances, the single nearest pair (3,3)–(3.4,3.2) at 0.4472,
 * page/SVG structure, and regression invariants for the old arc face and
 * boolean operations.
 */
import { expect } from 'chai';
import fs from 'fs';
import path from 'path';
import Flatten, {
  Point,
  Polygon,
  circle,
  polygon,
  BooleanOperations
} from '../index';

const Lab = require('../stance-gap/geometry');

const { unify, intersect, subtract } = BooleanOperations;

const htmlPath = path.resolve(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

describe('#stance-gap-lab geometry acceptance', function () {
  const report = Lab.evaluateAll();

  it('passes every shared geometry check', function () {
    expect(report.allPass).to.equal(true);
    expect(report.failed).to.equal(0);
    expect(report.checks.length).to.equal(23);
  });

  it('plots exactly seven stances in the spoken order', function () {
    expect(Lab.STANCES).to.have.length(7);
    expect(Lab.STANCES.map((s) => s.point)).to.deep.equal([
      [0, 0], [6, 1], [1, 5], [7, 6], [3, 3], [3.4, 3.2], [8, 2]
    ]);
  });

  it('finds the packed middle pair as the unique nearest pair', function () {
    const pairs = Lab.sortedPairs();
    expect(pairs).to.have.length(21);
    expect(pairs[0].ids).to.deep.equal(['packed-a', 'packed-b']);
    expect(pairs[0].distance).to.be.closeTo(Math.sqrt(0.4 * 0.4 + 0.2 * 0.2), 1e-12);
    expect(pairs[0].rounded).to.equal('0.4472');
    // unique to four decimals
    expect(pairs.filter((p) => p.rounded === '0.4472')).to.have.length(1);
  });

  it('quotes 0.4 / 0.2 component gaps for the nearest pair', function () {
    const nearest = Lab.pairOf('packed-a', 'packed-b');
    expect(Math.abs(nearest.points[1][0] - nearest.points[0][0])).to.be.closeTo(0.4, 1e-12);
    expect(Math.abs(nearest.points[1][1] - nearest.points[0][1])).to.be.closeTo(0.2, 1e-12);
    expect(nearest.rounded).to.equal('0.4472');
    expect(Math.abs(nearest.distance - Number('0.4472'))).to.be.lessThan(0.001);
  });

  it('quotes the runner-up distances 2.2361 and 2.8284', function () {
    expect(Lab.pairOf('east-near', 'east-far').rounded).to.equal('2.2361');
    expect(Lab.pairOf('north-west', 'packed-a').rounded).to.equal('2.8284');

    const pairs = Lab.sortedPairs();
    expect(pairs[1].ids).to.deep.equal(['east-near', 'east-far']);
    expect(pairs[2].ids).to.deep.equal(['north-west', 'packed-a']);
    expect(pairs[1].distance).to.be.greaterThan(pairs[0].distance + 1);
  });

  it('keeps the south-west entry foot out of the nearest pair', function () {
    const entry = Lab.pairOf('entry-southwest', 'packed-a');
    expect(entry.rounded).to.equal('4.2426');
    expect(entry.distance).to.be.greaterThan(Lab.pairOf('packed-a', 'packed-b').distance);
  });

  it('marks only the two packed stances solid and (6,1)/(8,2) hollow', function () {
    const solid = Lab.STANCES.filter((s) => s.role === 'solid');
    const hollow = Lab.STANCES.filter((s) => s.role === 'hollow');
    const neutral = Lab.STANCES.filter((s) => s.role === 'neutral');

    expect(solid.map((s) => s.point)).to.deep.equal([[3, 3], [3.4, 3.2]]);
    expect(hollow.map((s) => s.point)).to.deep.equal([[6, 1], [8, 2]]);
    expect(neutral).to.have.length(3);
    expect(solid.map((s) => s.id)).to.deep.equal(Lab.NEAREST_IDS);
  });

  it('keeps the old arc face center, radius and area as recorded', function () {
    expect(Lab.ARC_FACE.center).to.deep.equal([-3, -3]);
    expect(Lab.ARC_FACE.radius).to.equal(1.5);
    expect(Lab.ARC_FACE.area).to.be.closeTo(2.25 * Math.PI, 1e-12);
    expect(Lab.fixed4(Lab.ARC_FACE.area)).to.equal('7.0686');
    expect(Lab.OLD_RECT.area).to.equal(16);
  });
});

describe('#stance-gap-lab page structure', function () {
  it('renders one stance diagram with seven stances', function () {
    expect(html).to.include('id="stage-svg"');
    expect(html).to.include('stance-gap/geometry.js');
    const svg = html.match(/<svg[^>]*id="stage-svg"[\s\S]*?<\/svg>/)[0];
    const solid = (svg.match(/class="stance solid"/g) || []).length;
    const hollow = (svg.match(/class="stance hollow"/g) || []).length;
    const neutral = (svg.match(/class="stance neutral"/g) || []).length;
    expect(solid).to.equal(2);
    expect(hollow).to.equal(2);
    expect(neutral).to.equal(3);
    expect(solid + hollow + neutral).to.equal(7);
  });

  it('draws exactly one short-link, between (3,3) and (3.4,3.2)', function () {
    const svg = html.match(/<svg[^>]*id="stage-svg"[\s\S]*?<\/svg>/)[0];
    expect((svg.match(/<line\b/g) || []).length).to.equal(1);
    expect((svg.match(/class="gap-link"/g) || []).length).to.equal(1);
    expect(html).to.include('data-role="nearest-link"');
    expect(html).to.include('data-from="3,3" data-to="3.4,3.2"');
    expect(html).to.include('data-length="0.4472"');
  });

  it('labels the short link with 0.4472 and repeats it in the page corner', function () {
    expect(html).to.include('id="gap-length"');
    expect(html).to.include('id="corner-value"');
    const corner = html.match(/<g id="corner-value"[\s\S]*?<\/g>/)[0];
    expect(corner).to.include('data-value="0.4472"');
    expect(corner).to.include('0.4472');
  });

  it('quotes the runner-up 2.2361 without connecting the hollow pair', function () {
    expect(html).to.include('2.2361');
    expect(html).to.include('2.8284');
    const svg = html.match(/<svg[^>]*id="stage-svg"[\s\S]*?<\/svg>/)[0];
    expect((svg.match(/data-from=/g) || []).length).to.equal(1);
  });

  it('does not depend on remote resources', function () {
    const withoutSvgNs = html.replace(/https?:\/\/www\.w3\.org\/2000\/svg/g, '');
    expect(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(withoutSvgNs)).to.equal(false);
  });
});

describe('#stance-gap-lab flatten-js cross-checks', function () {
  const libPoints = Lab.STANCES.map((s) => new Point(s.point[0], s.point[1]));

  it('recomputes all 21 pair distances with the library', function () {
    let nearest = Infinity;
    let nearestPair = null;
    let runnerUp = Infinity;
    for (let i = 0; i < libPoints.length; i++) {
      for (let j = i + 1; j < libPoints.length; j++) {
        const [d] = libPoints[i].distanceTo(libPoints[j]);
        if (d < nearest) { runnerUp = nearest; nearest = d; nearestPair = [i, j]; }
        else if (d < runnerUp) { runnerUp = d; }
      }
    }
    expect(nearestPair).to.deep.equal([4, 5]);
    expect(nearest.toFixed(4)).to.equal('0.4472');
    expect(nearest).to.be.closeTo(Math.sqrt(0.4 * 0.4 + 0.2 * 0.2), 1e-12);
    expect(runnerUp.toFixed(4)).to.equal('2.2361');
    expect(runnerUp).to.be.greaterThan(nearest + 1);
  });

  it('quotes library distances 0.4472 / 2.2361 / 2.8284 / 4.2426', function () {
    const d = (a, b) => new Point(a[0], a[1]).distanceTo(new Point(b[0], b[1]))[0].toFixed(4);
    expect(d([3, 3], [3.4, 3.2])).to.equal('0.4472');
    expect(d([6, 1], [8, 2])).to.equal('2.2361');
    expect(d([1, 5], [3, 3])).to.equal('2.8284');
    expect(d([0, 0], [3, 3])).to.equal('4.2426');
  });

  it('preserves the old arc face center, radius and area through union/intersect/subtract', function () {
    const oldArc = new Polygon();
    oldArc.addFace([circle(new Point(-3, -3), 1.5).toArc(Flatten.CW)]);
    const oldRect = new Polygon([
      new Point(-5, -5), new Point(-1, -5),
      new Point(-1, -1), new Point(-5, -1)
    ]);

    const areaBefore = oldArc.area();
    const arcBefore = [...oldArc.faces][0].first.shape;
    const centerBefore = { x: arcBefore.center.x, y: arcBefore.center.y };
    const radiusBefore = arcBefore.r;
    const rectAreaBefore = oldRect.area();

    expect(unify(oldArc, oldRect).area()).to.be.closeTo(16, 1e-8);
    expect(intersect(oldArc, oldRect).area()).to.be.closeTo(2.25 * Math.PI, 1e-8);
    expect(subtract(oldArc, oldRect).area()).to.be.closeTo(0, 1e-8);

    const arcAfter = [...oldArc.faces][0].first.shape;
    expect(oldArc.area()).to.be.closeTo(areaBefore, 1e-12);
    expect(oldArc.area()).to.be.closeTo(2.25 * Math.PI, 1e-10);
    expect(arcAfter.center.x).to.equal(centerBefore.x);
    expect(arcAfter.center.y).to.equal(centerBefore.y);
    expect(arcAfter.center.x).to.equal(-3);
    expect(arcAfter.center.y).to.equal(-3);
    expect(arcAfter.r).to.be.closeTo(radiusBefore, 1e-12);
    expect(arcAfter.r).to.be.closeTo(1.5, 1e-12);
    expect(oldRect.area()).to.be.closeTo(rectAreaBefore, 1e-12);
    expect(oldRect.area()).to.be.closeTo(16, 1e-10);
  });

  it('keeps straight polygon areas unchanged through boolean operations', function () {
    const a = polygon([[0, 0], [4, 0], [4, 3], [0, 3]].map(([x, y]) => new Point(x, y)));
    const b = polygon([[2, 0], [6, 0], [6, 3], [2, 3]].map(([x, y]) => new Point(x, y)));

    expect(a.area()).to.be.closeTo(12, 1e-10);
    expect(b.area()).to.be.closeTo(12, 1e-10);
    expect(unify(a, b).area()).to.be.closeTo(18, 1e-8);
    expect(intersect(a, b).area()).to.be.closeTo(6, 1e-8);
    expect(subtract(a, b).area()).to.be.closeTo(6, 1e-8);
    expect(a.area()).to.be.closeTo(12, 1e-10);
    expect(b.area()).to.be.closeTo(12, 1e-10);
  });
});
