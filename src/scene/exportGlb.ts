import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as THREE from 'three';

export interface GlbExportResult {
  bytes: number;
  filename: string;
}

/**
 * Exports a Three.js scene group to binary GLB with all named node hierarchies and userData preserved.
 */
export function exportObjectToGlb(
  object: THREE.Object3D,
  filename = 'forma-1-10-rc-car-teardown.glb',
): Promise<GlbExportResult> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          resolve({ bytes: result.byteLength, filename });
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename.replace(/\.glb$/i, '.gltf');
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          resolve({ bytes: blob.size, filename: link.download });
        }
      },
      (error) => reject(error),
      { binary: true, includeCustomExtensions: false },
    );
  });
}
