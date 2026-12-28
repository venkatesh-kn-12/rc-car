import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeEffectiveExplodeFactor,
  computeFramedCamera,
  easeOutCubic,
  resolvePartVisualState,
  SELECTION_HIGHLIGHT_CONFIG,
  stepLinearProgress,
} from './selectionHighlight';

function relativeLuminance(hex: number): number {
  const r = ((hex >> 16) & 0xff) / 255;
  const g = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('outline colors are dark, non-white, and non-glowing', () => {
  const colors = [
    SELECTION_HIGHLIGHT_CONFIG.selectedOutlineColor,
    SELECTION_HIGHLIGHT_CONFIG.connectedOutlineColor,
    SELECTION_HIGHLIGHT_CONFIG.hoverOutlineColor,
    SELECTION_HIGHLIGHT_CONFIG.connectionLineColor,
    SELECTION_HIGHLIGHT_CONFIG.leaderLineColor,
  ];
  for (const hex of colors) {
    assert.notEqual(hex, 0xffffff, 'Outline/line color must never be white');
    assert.ok(
      relativeLuminance(hex) < 0.45,
      `Outline/line color 0x${hex.toString(16)} must remain dark (luminance < 0.45)`,
    );
  }
});

test('selected part keeps exact original material while others dim to 25-35% and darken by 0.5', () => {
  const connected = new Set(['esc', 'power_switch']);
  const empty = new Set<string>();

  const selected = resolvePartVisualState('battery_2s_strap', 'battery_2s_strap', null, connected, empty, {
    hasSelection: true,
    isIsolate: false,
    isXray: false,
    isBodyShell: false,
  });
  assert.equal(selected.role, 'selected');
  assert.equal(selected.useOriginalMaterial, true);
  assert.equal(selected.colorMultiplier, 1);
  assert.equal(selected.opacity, 1);
  assert.equal(selected.depthWrite, true);
  assert.equal(selected.outlineColor, SELECTION_HIGHLIGHT_CONFIG.selectedOutlineColor);

  const conn = resolvePartVisualState('esc', 'battery_2s_strap', null, connected, empty, {
    hasSelection: true,
    isIsolate: false,
    isXray: false,
    isBodyShell: false,
  });
  assert.equal(conn.role, 'connected');
  assert.equal(conn.useOriginalMaterial, false);
  assert.ok(conn.opacity >= 0.25 && conn.opacity <= 0.35);
  assert.ok(conn.colorMultiplier < 1);
  assert.equal(conn.depthWrite, false);
  assert.equal(conn.outlineColor, SELECTION_HIGHLIGHT_CONFIG.connectedOutlineColor);

  const dimmed = resolvePartVisualState('wheels_slick_tyres', 'battery_2s_strap', null, connected, empty, {
    hasSelection: true,
    isIsolate: false,
    isXray: false,
    isBodyShell: false,
  });
  assert.equal(dimmed.role, 'dimmed');
  assert.equal(dimmed.useOriginalMaterial, false);
  assert.ok(dimmed.opacity >= 0.25 && dimmed.opacity <= 0.35);
  assert.equal(dimmed.colorMultiplier, 0.5);
  assert.equal(dimmed.depthWrite, false);
  assert.equal(dimmed.outlineColor, null);
});

test('hover keeps original material with dark outline and zero brightening', () => {
  const hovered = resolvePartVisualState('esc', null, 'esc', new Set(), new Set(), {
    hasSelection: false,
    isIsolate: false,
    isXray: false,
    isBodyShell: false,
  });
  assert.equal(hovered.role, 'hovered');
  assert.equal(hovered.useOriginalMaterial, true);
  assert.equal(hovered.colorMultiplier, 1);
  assert.equal(hovered.opacity, 1);
  assert.equal(hovered.outlineColor, SELECTION_HIGHLIGHT_CONFIG.hoverOutlineColor);
});

test('X-Ray and Isolate modes keep selected part opaque and original', () => {
  const xraySelected = resolvePartVisualState('body_shell', 'body_shell', null, new Set(), new Set(), {
    hasSelection: true,
    isIsolate: false,
    isXray: true,
    isBodyShell: true,
  });
  assert.equal(xraySelected.useOriginalMaterial, true);
  assert.equal(xraySelected.opacity, 1);
  assert.equal(xraySelected.depthWrite, true);

  const xrayUnselected = resolvePartVisualState('body_shell', null, null, new Set(), new Set(), {
    hasSelection: false,
    isIsolate: false,
    isXray: true,
    isBodyShell: true,
  });
  assert.equal(xrayUnselected.useOriginalMaterial, false);
  assert.equal(xrayUnselected.opacity, 0.22);
  assert.equal(xrayUnselected.depthWrite, false);

  const isoOther = resolvePartVisualState('esc', 'battery_2s_strap', null, new Set(['esc']), new Set(), {
    hasSelection: true,
    isIsolate: true,
    isXray: false,
    isBodyShell: false,
  });
  assert.equal(isoOther.opacity, 0);
});

test('cloning for dim state never mutates original Three.js material properties', () => {
  const original = new THREE.MeshStandardMaterial({
    color: 0xb8220d,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.38,
    metalness: 0.08,
    opacity: 1,
    transparent: false,
    depthWrite: true,
  });
  const snapshotColor = original.color.getHex();
  const snapshotEmissive = original.emissive.getHex();
  const snapshotEmissiveInt = original.emissiveIntensity;
  const snapshotRoughness = original.roughness;
  const snapshotOpacity = original.opacity;
  const snapshotTransparent = original.transparent;
  const snapshotDepthWrite = original.depthWrite;

  // Mirror buildRcCar.ts clone-and-dim strategy
  const visual = resolvePartVisualState('body_shell', 'esc', null, new Set(), new Set(), {
    hasSelection: true,
    isIsolate: false,
    isXray: false,
    isBodyShell: true,
  });
  const cloned = original.clone();
  cloned.color.multiplyScalar(visual.colorMultiplier);
  cloned.emissive.setHex(0x000000);
  cloned.emissiveIntensity = 0;
  cloned.opacity = visual.opacity;
  cloned.transparent = visual.transparent;
  cloned.depthWrite = visual.depthWrite;

  // Assert cloned material is darkened and translucent
  assert.ok(cloned.opacity < 0.36);
  assert.equal(cloned.depthWrite, false);
  assert.notEqual(cloned.color.getHex(), snapshotColor);

  // Assert original material is 100% untouched
  assert.equal(original.color.getHex(), snapshotColor);
  assert.equal(original.emissive.getHex(), snapshotEmissive);
  assert.equal(original.emissiveIntensity, snapshotEmissiveInt);
  assert.equal(original.roughness, snapshotRoughness);
  assert.equal(original.opacity, snapshotOpacity);
  assert.equal(original.transparent, snapshotTransparent);
  assert.equal(original.depthWrite, snapshotDepthWrite);

  original.dispose();
  cloned.dispose();
});

test('tear-out animation eases out over 300-500ms and reverses cleanly', () => {
  const dur = SELECTION_HIGHLIGHT_CONFIG.tearOutDurationMs;
  assert.ok(dur >= 300 && dur <= 500, 'Tear-out duration must be 300-500ms');
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.8, 'easeOutCubic should accelerate fast and settle gently');

  const mid = stepLinearProgress(0, 1, dur / 2000, dur);
  assert.ok(Math.abs(mid - 0.5) < 0.01);
  const done = stepLinearProgress(mid, 1, dur / 2000, dur);
  assert.equal(done, 1);

  const back = stepLinearProgress(1, 0, dur / 1000, dur);
  assert.equal(back, 0);
  assert.equal(computeEffectiveExplodeFactor(0.2, 0.5), easeOutCubic(0.5));
  assert.equal(computeEffectiveExplodeFactor(0.95, 0.1), 0.95);
});

test('computeFramedCamera frames selected part comfortably above floor', () => {
  const framed = computeFramedCamera([0.4, 0.35, 0.3], [-4.55, 2.08, 4.18], [0, 0.08, 0], 0.48, 34);
  const dist = Math.hypot(
    framed.position[0] - framed.target[0],
    framed.position[1] - framed.target[1],
    framed.position[2] - framed.target[2],
  );
  assert.ok(dist >= 2.8 && dist <= 6.5);
  assert.ok(framed.position[1] >= 0.85);
});
