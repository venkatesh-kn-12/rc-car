import test from 'node:test';
import assert from 'node:assert/strict';
import { RC_PARTS_CONTRACT, GUIDED_TOURS, BUILD_GUIDE_CHAPTERS } from '../data/rcContract';
import {
  clampExplodeFactor,
  clampSteer,
  clampThrottle,
  computeAckermannAngles,
  computeAssemblyOrderFactor,
  computeTelemetry,
  getAdjacentTourPartId,
} from './teardownPhysics';

test('contract contains all 20 unique named RC car nodes', () => {
  assert.equal(RC_PARTS_CONTRACT.length, 20);
  const ids = new Set(RC_PARTS_CONTRACT.map((p) => p.id));
  assert.equal(ids.size, 20);
  for (const part of RC_PARTS_CONTRACT) {
    assert.ok(part.displayName.length > 0);
    assert.ok(part.approxMassGrams > 0);
    assert.equal(part.explodeAxis.length, 3);
    for (const conn of part.connections) {
      assert.ok(ids.has(conn), `Invalid connection ${conn} on ${part.id}`);
    }
  }
});

test('guided tours and 13-chapter build guide are complete', () => {
  assert.equal(GUIDED_TOURS.length, 5);
  assert.equal(BUILD_GUIDE_CHAPTERS.length, 13);
  for (const tour of GUIDED_TOURS) {
    assert.ok(tour.stops.length >= 2);
  }
});

test('clampExplodeFactor, clampThrottle, clampSteer keep safe bounds', () => {
  assert.equal(clampExplodeFactor(-0.5), 0);
  assert.equal(clampExplodeFactor(1.8), 1);
  assert.equal(clampExplodeFactor(Number.NaN), 0);
  assert.equal(clampThrottle(-10), 0);
  assert.equal(clampThrottle(140), 100);
  assert.equal(clampSteer(-45), -30);
  assert.equal(clampSteer(45), 30);
});

test('computeAckermannAngles gives larger angle to inner wheel during turn', () => {
  const straight = computeAckermannAngles(0);
  assert.equal(straight.leftRad, 0);
  assert.equal(straight.rightRad, 0);

  const right = computeAckermannAngles(20);
  assert.ok(right.leftRad > right.rightRad);
  assert.ok(right.leftRad > 0 && right.rightRad > 0);

  const left = computeAckermannAngles(-20);
  assert.ok(Math.abs(left.rightRad) > Math.abs(left.leftRad));
  assert.ok(left.leftRad < 0 && left.rightRad < 0);
});

test('computeTelemetry scales RPM, speed, PWM, sensors, and voltage sag', () => {
  const idle = computeTelemetry(0, 0);
  const full = computeTelemetry(100, 20);
  assert.equal(idle.escPwmUs, 1500);
  assert.equal(full.escPwmUs, 2000);
  assert.ok(full.rpm > idle.rpm);
  assert.ok(full.speedKmh > idle.speedKmh);
  assert.ok(full.batteryVolts < idle.batteryVolts);
  assert.ok(full.sensorLeftMm > full.sensorRightMm);
});

test('computeAssemblyOrderFactor staggers disassembly in reverse build order', () => {
  assert.equal(computeAssemblyOrderFactor(0, 20), 0);
  assert.equal(computeAssemblyOrderFactor(1, 20), 1);
  const shellMid = computeAssemblyOrderFactor(0.35, 20);
  const chassisMid = computeAssemblyOrderFactor(0.35, 1);
  assert.ok(shellMid > chassisMid, 'Outer body shell should separate before lower chassis');
});

test('getAdjacentTourPartId cycles through all 20 parts cleanly', () => {
  const first = getAdjacentTourPartId(null, 'next');
  assert.equal(first, 'chassis_plate');
  const wrappedPrev = getAdjacentTourPartId(first, 'prev');
  assert.equal(wrappedPrev, 'body_shell');
});
