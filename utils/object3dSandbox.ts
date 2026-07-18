import * as THREE from 'three'

export interface Object3DSandboxAudio {
  bass?: number
  mids?: number
  treble?: number
  volume?: number
  kick?: number
  beat?: number
  energy?: number
}

export interface Object3DSandboxContext {
  THREE: typeof THREE
  scene: THREE.Scene
  camera: THREE.Camera
  root: THREE.Object3D
  options: Record<string, number | string | boolean>
  time: number
  audio: Object3DSandboxAudio
}

export type Object3DSandboxUpdateFn = (time: number, audio: Object3DSandboxAudio) => void

/**
 * Run a Three.js scene snippet. The snippet receives
 * `(THREE, scene, camera, root, options, time, audio)` and should attach
 * meshes under `root`. Optional per-frame work can be assigned to
 * `root.userData.update`.
 *
 * Meshes accidentally added to `scene` (instead of `root`) are reparented
 * under `root` so framing and layer transforms still work.
 */
export function runObject3DSceneCode(
  code: string,
  ctx: Object3DSandboxContext,
): { error: string | null; meshCount: number } {
  try {
    const before = collectSceneObjectIds(ctx.scene, ctx.root)

    // eslint-disable-next-line no-new-func
    const fn = new Function(
      'THREE',
      'scene',
      'camera',
      'root',
      'options',
      'time',
      'audio',
      `"use strict";\n${code}`,
    )
    fn(ctx.THREE, ctx.scene, ctx.camera, ctx.root, ctx.options, ctx.time, ctx.audio)

    reparentOrphanSceneObjects(ctx.scene, ctx.root, before)

    const meshCount = countMeshes(ctx.root)
    if (meshCount === 0 && typeof ctx.root.userData.update !== 'function') {
      return {
        error:
          'No meshes found. Attach geometry with root.add(mesh) (not scene.add), or set root.userData.update.',
        meshCount: 0,
      }
    }

    return { error: null, meshCount }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { error: message, meshCount: 0 }
  }
}

function collectSceneObjectIds(scene: THREE.Scene, root: THREE.Object3D): Set<number> {
  const ids = new Set<number>()
  for (const child of scene.children) {
    if (child === root) continue
    ids.add(child.id)
  }
  return ids
}

/** Move newly added non-light scene children under `root`. */
function reparentOrphanSceneObjects(
  scene: THREE.Scene,
  root: THREE.Object3D,
  beforeIds: Set<number>,
) {
  const orphans: THREE.Object3D[] = []
  for (const child of scene.children) {
    if (child === root) continue
    if (beforeIds.has(child.id)) continue
    if ((child as THREE.Light).isLight) continue
    orphans.push(child)
  }
  for (const orphan of orphans) {
    scene.remove(orphan)
    root.add(orphan)
  }
}

function countMeshes(root: THREE.Object3D): number {
  let count = 0
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) count += 1
  })
  return count
}

export function clearObject3DRoot(root: THREE.Object3D) {
  while (root.children.length > 0) {
    const child = root.children[0]
    root.remove(child)
    disposeObject3D(child)
  }
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  root.scale.set(1, 1, 1)
  delete root.userData.update
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((node) => {
    const mesh = node as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const material = mesh.material
    if (Array.isArray(material)) {
      for (const m of material) m.dispose()
    } else if (material) {
      material.dispose()
    }
  })
}
