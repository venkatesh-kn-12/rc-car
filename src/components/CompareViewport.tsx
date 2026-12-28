import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAR_CONFIGURATIONS, ContractPartId } from '../data/rcContract';
import { createRcMaterials, createStudioBackdropMaterial } from '../scene/materials';
import { buildRcCar } from '../scene/buildRcCar';
import { getTeardownPartById } from '../utils/teardownPhysics';

interface CompareViewportProps {
  shellVisible: boolean;
  isSoftwareGl: boolean;
  expanded?: boolean;
  initialSelectedPartId?: ContractPartId | null;
}

function computeComparePixelRatio(width: number, height: number, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1;
  const nativeDpr = window.devicePixelRatio || 1;
  const targetMinPr = width > 0 ? Math.min(2, 1920 / width) : 1;
  const desired = Math.min(3, Math.max(nativeDpr, targetMinPr));
  const maxPrForCap = 3840 / Math.max(width, height, 1);
  return Math.max(1, Math.min(desired, maxPrForCap));
}

/**
 * Single-WebGLRenderer side-by-side comparison viewport using scissor/viewport halves.
 * Both cars share one synchronized OrbitControls camera so geometry differences
 * (wheelbase and nose sensor height) read immediately at the exact same angle.
 */
export function CompareViewport({
  shellVisible,
  isSoftwareGl,
  expanded = false,
  initialSelectedPartId = null,
}: CompareViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedPartId, setSelectedPartId] = useState<ContractPartId | null>(initialSelectedPartId);
  const applyShellRef = useRef<(visible: boolean) => void>(() => {});
  const applySelectionRef = useRef<(id: ContractPartId | null) => void>(() => {});

  useEffect(() => {
    applyShellRef.current(shellVisible);
  }, [shellVisible]);

  useEffect(() => {
    applySelectionRef.current(selectedPartId);
  }, [selectedPartId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(computeComparePixelRatio(width, height, isSoftwareGl));
    renderer.setSize(width, height);
    renderer.setScissorTest(true);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute(
      'aria-label',
      'Side-by-side comparison of Baseline and Long Wheelbase RC car configurations',
    );
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();

    const materials = createRcMaterials(renderer.capabilities.getMaxAnisotropy(), isSoftwareGl);

    const backdropGeo = new THREE.SphereGeometry(38, 28, 18);
    const backdropMat = createStudioBackdropMaterial();

    const floorGeo = new THREE.PlaneGeometry(36, 36);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ color: 0x1b1e24, opacity: 0.24 });
    const shadowGeo = new THREE.PlaneGeometry(6.1, 3.45);

    const buildPaneScene = (configIndex: number) => {
      const cfg = CAR_CONFIGURATIONS[configIndex];
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xcfd3d8);
      scene.fog = new THREE.Fog(0xd1d5da, 24, 56);
      scene.environment = envTarget.texture;

      scene.add(new THREE.Mesh(backdropGeo, backdropMat));

      scene.add(new THREE.HemisphereLight(0xeef2f6, 0x7e838a, 0.5));
      const key = new THREE.DirectionalLight(0xfffaf2, 1.9);
      key.position.set(-4.4, 6.8, 4.5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xd4e0f0, 0.7);
      rim.position.set(5.2, 3.8, -3.8);
      scene.add(rim);
      const fill = new THREE.DirectionalLight(0xffffff, 0.22);
      fill.position.set(3.0, 2.0, 5.0);
      scene.add(fill);

      scene.add(new THREE.Mesh(floorGeo, floorMat));

      const grid = new THREE.GridHelper(8, 16, 0xb8bcc4, 0xc6cacf);
      grid.position.y = 0.004;
      if (!Array.isArray(grid.material)) {
        grid.material.transparent = true;
        grid.material.opacity = 0.14;
      }
      scene.add(grid);

      const rig = buildRcCar(materials, cfg);
      rig.bodyShellGroup.visible = shellVisible;
      scene.add(rig.root);

      const shadowPlane = new THREE.Mesh(shadowGeo, materials.shadowDiscMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.012;
      scene.add(shadowPlane);

      return { scene, rig };
    };

    const leftPane = buildPaneScene(0);
    const rightPane = buildPaneScene(1);

    const getStacked = (w: number) => w < 640;
    let stacked = getStacked(width);

    const halfAspect = stacked
      ? width / Math.max(1, height / 2)
      : Math.max(1, width / 2) / height;

    const camera = new THREE.PerspectiveCamera(stacked ? 46 : 40, halfAspect, 0.1, 50);
    camera.position.set(-5.3, 2.35, 4.95);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.18, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.0;
    controls.maxDistance = 12.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.update();

    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let frameId = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const drawBoth = () => {
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      stacked = getStacked(w);
      controls.update();

      if (stacked) {
        const hh = Math.max(1, Math.floor(h / 2));
        camera.aspect = w / hh;
        camera.updateProjectionMatrix();

        // Top half: Baseline (WebGL Y=0 is bottom)
        renderer.setViewport(0, hh, w, h - hh);
        renderer.setScissor(0, hh, w, h - hh);
        renderer.render(leftPane.scene, camera);

        // Bottom half: Long Wheelbase + High Sensor
        renderer.setViewport(0, 0, w, hh);
        renderer.setScissor(0, 0, w, hh);
        renderer.render(rightPane.scene, camera);
      } else {
        const hw = Math.max(1, Math.floor(w / 2));
        camera.aspect = hw / h;
        camera.updateProjectionMatrix();

        // Left half: Baseline
        renderer.setViewport(0, 0, hw, h);
        renderer.setScissor(0, 0, hw, h);
        renderer.render(leftPane.scene, camera);

        // Right half: Long Wheelbase + High Sensor
        renderer.setViewport(hw, 0, w - hw, h);
        renderer.setScissor(hw, 0, w - hw, h);
        renderer.render(rightPane.scene, camera);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        drawBoth();
        const done = () => {
          renderBusy = false;
          if (!disposed && renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    let hoveredId: ContractPartId | null = null;
    let activeSelectedId: ContractPartId | null = initialSelectedPartId;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const applyHighlightBoth = () => {
      const connected = new Set<ContractPartId>();
      if (activeSelectedId) {
        const meta = getTeardownPartById(activeSelectedId);
        meta?.connections.forEach((c) => connected.add(c));
      }
      for (const pane of [leftPane, rightPane]) {
        pane.rig.setHighlight(activeSelectedId, hoveredId, connected, new Set(), {
          isXray: false,
          isIsolate: false,
        });
        pane.rig.updateConnectionLines(activeSelectedId, connected, false);
      }
    };

    const pickInPane = (e: PointerEvent): ContractPartId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      let targetPane = leftPane;
      if (stacked) {
        const hh = rect.height / 2;
        if (ly >= hh) {
          targetPane = rightPane;
          pointerNdc.set((lx / rect.width) * 2 - 1, -((ly - hh) / hh) * 2 + 1);
        } else {
          pointerNdc.set((lx / rect.width) * 2 - 1, -(ly / hh) * 2 + 1);
        }
      } else {
        const hw = rect.width / 2;
        if (lx >= hw) {
          targetPane = rightPane;
          pointerNdc.set(((lx - hw) / hw) * 2 - 1, -(ly / rect.height) * 2 + 1);
        } else {
          pointerNdc.set((lx / hw) * 2 - 1, -(ly / rect.height) * 2 + 1);
        }
      }
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = targetPane.rig.interactableMeshes.filter(
        (m) => m.visible && (!m.parent || m.parent.visible),
      );
      const hits = raycaster.intersectObjects(targets, false);
      return hits.length > 0 ? ((hits[0].object.userData.partId as ContractPartId) ?? null) : null;
    };

    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      const pid = pickInPane(e);
      if (pid !== hoveredId) {
        hoveredId = pid;
        renderer.domElement.style.cursor = pid ? 'pointer' : 'grab';
        applyHighlightBoth();
        requestRender();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const pid = pickInPane(e);
      const next = pid && pid !== activeSelectedId ? pid : null;
      activeSelectedId = next;
      setSelectedPartId(next);
      applyHighlightBoth();
      requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);

    applyShellRef.current = (visible: boolean) => {
      leftPane.rig.bodyShellGroup.visible = visible;
      rightPane.rig.bodyShellGroup.visible = visible;
      requestRender();
    };
    applySelectionRef.current = (id: ContractPartId | null) => {
      activeSelectedId = id;
      applyHighlightBoth();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = entry.contentRect.width;
        const nh = entry.contentRect.height;
        if (nw < 10 || nh < 10) continue;
        renderer.setPixelRatio(computeComparePixelRatio(nw, nh, isSoftwareGl));
        renderer.setSize(nw, nh);
        requestRender();
      }
    });
    ro.observe(container);

    // Apply initial highlight + draw initial frame synchronously so compare stage is never blank
    applyHighlightBoth();
    drawBoth();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      controls.dispose();
      leftPane.rig.dispose();
      rightPane.rig.dispose();
      materials.dispose();
      backdropGeo.dispose();
      backdropMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      shadowGeo.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isSoftwareGl]);

  const [leftCfg, rightCfg] = CAR_CONFIGURATIONS;

  return (
    <div
      data-testid="compare-mode-stage"
      className={expanded ? 'flex flex-col gap-3 w-full flex-1 min-h-0' : 'space-y-3 w-full'}
    >
      <div
        className={
          expanded
            ? 'relative w-full flex-1 min-h-[380px] rounded-lg overflow-hidden border border-hairline bg-[#cfd3d8]'
            : 'relative w-full aspect-[4/5] sm:aspect-[16/8] min-h-[380px] max-h-[540px] rounded-lg overflow-hidden border border-hairline bg-[#cfd3d8]'
        }
      >
        <div ref={mountRef} className="w-full h-full" />
        {/* Center divider hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px sm:inset-x-auto sm:left-1/2 sm:top-0 sm:bottom-0 sm:w-px sm:h-auto bg-hairline"
        />
        {/* Labels matching scissor halves */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-[rgba(255,255,255,0.92)] border border-hairline text-[11px] font-medium text-ink">
          {leftCfg.label}
        </div>
        <div className="pointer-events-none absolute top-[calc(50%+10px)] left-2.5 sm:top-2.5 sm:left-[calc(50%+10px)] px-2.5 py-1 rounded bg-[rgba(255,255,255,0.92)] border border-hairline text-[11px] font-medium text-ink">
          {rightCfg.label}
        </div>
        {selectedPartId && (
          <button
            type="button"
            onClick={() => setSelectedPartId(null)}
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded bg-[#0f4c5c] text-white text-[11px] font-medium hover:bg-[#0a3844] cursor-pointer"
          >
            {getTeardownPartById(selectedPartId)?.displayName ?? selectedPartId} · Back to full view
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {CAR_CONFIGURATIONS.map((cfg) => (
          <div
            key={cfg.id}
            className="bg-surface border border-hairline rounded-lg p-3 space-y-1"
          >
            <div className="font-semibold text-ink">{cfg.label}</div>
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-ink-secondary text-[11px]">
              <span>Wheelbase ≈ {cfg.approxWheelbaseMm} mm</span>
              <span aria-hidden="true">·</span>
              <span>Sensor height ≈ {cfg.approxSensorHeightMm} mm</span>
            </div>
            <p className="text-ink-secondary leading-snug">{cfg.notes}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
