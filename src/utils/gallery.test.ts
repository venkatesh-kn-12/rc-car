import test from 'node:test';
import assert from 'node:assert/strict';
import { CHASSIS_SUBSYSTEMS, STUDIO_PLATES } from '../data/plates';
import { ViewId } from '../types/studio';
import {
  clampComparePercent,
  clampPanPercent,
  clampZoom,
  ensureDistinctCompareViews,
  getAdjacentViewId,
  getPlateById,
  getSubsystemById,
  getSubsystemsForView,
} from './gallery';

test('getAdjacentViewId cycles forward and backward with wrap-around', () => {
  assert.equal(
    getAdjacentViewId(STUDIO_PLATES, ViewId.FrontThreeQuarter, 'next'),
    ViewId.SideProfile,
  );
  assert.equal(
    getAdjacentViewId(STUDIO_PLATES, ViewId.Cutaway, 'next'),
    ViewId.FrontThreeQuarter,
  );
  assert.equal(
    getAdjacentViewId(STUDIO_PLATES, ViewId.FrontThreeQuarter, 'prev'),
    ViewId.Cutaway,
  );
});

test('getPlateById returns requested plate or falls back to first', () => {
  const plate = getPlateById(STUDIO_PLATES, ViewId.Cutaway);
  assert.equal(plate.plateNumber, '04');
  assert.equal(plate.shortLabel, 'Cutaway');
});

test('clampComparePercent clamps out-of-range and invalid values', () => {
  assert.equal(clampComparePercent(-10), 4);
  assert.equal(clampComparePercent(120), 96);
  assert.equal(clampComparePercent(52.4), 52);
  assert.equal(clampComparePercent(Number.NaN), 50);
});

test('clampZoom and clampPanPercent enforce safe bounds', () => {
  assert.equal(clampZoom(0.5), 1);
  assert.equal(clampZoom(4), 2.5);
  assert.equal(clampZoom(1.75), 1.75);
  assert.equal(clampPanPercent(12, 1), 50);
  assert.equal(clampPanPercent(0, 2), 25);
  assert.equal(clampPanPercent(100, 2), 75);
});

test('getSubsystemsForView returns all 9 internal parts on the cutaway view', () => {
  const cutawayParts = getSubsystemsForView(CHASSIS_SUBSYSTEMS, ViewId.Cutaway);
  assert.equal(cutawayParts.length, 9);
  for (const part of cutawayParts) {
    assert.ok(part.position.x >= 0 && part.position.x <= 100);
    assert.ok(part.position.y >= 0 && part.position.y <= 100);
  }
});

test('getSubsystemById handles missing and valid ids', () => {
  assert.equal(getSubsystemById(CHASSIS_SUBSYSTEMS, null), null);
  assert.equal(getSubsystemById(CHASSIS_SUBSYSTEMS, 'missing'), null);
  assert.equal(
    getSubsystemById(CHASSIS_SUBSYSTEMS, 'lipo-battery')?.name,
    '2S LiPo battery & strap',
  );
});

test('ensureDistinctCompareViews keeps left and right views different', () => {
  const result = ensureDistinctCompareViews(
    STUDIO_PLATES,
    ViewId.TopDown,
    ViewId.TopDown,
    'left',
  );
  assert.equal(result.leftId, ViewId.TopDown);
  assert.notEqual(result.rightId, ViewId.TopDown);
});
