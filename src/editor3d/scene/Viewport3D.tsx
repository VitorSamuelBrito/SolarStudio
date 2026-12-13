import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { moduleCorners, obstacleCorners, type ModuleSpec, type Obstacle, type PlacedModule } from '../geometry/layout'
import { planeCorners, type RoofPlane, type Vec3 } from '../geometry/roof'

export type Picked = { kind: 'plane' | 'module'; id: string } | null
interface Props { sunPos?: { azimuthDeg: number; elevationDeg: number } | null; shade?: Record<string, number> | null; planes: RoofPlane[]; obstacles: Obstacle[]; modules: PlacedModule[]; spec: ModuleSpec | null; selected: Picked; onPick: (p: Picked) => void }
interface Ctx { camera: THREE.PerspectiveCamera; controls: OrbitControls; render: () => void; content: THREE.Group; pickables: THREE.Object3D[]; moduleIds: string[]; framed: boolean; renderer: THREE.WebGLRenderer; box: THREE.Box3 | null; light: THREE.DirectionalLight }

/** Modelo (x Leste, y Norte, z Cima) -> Three.js (Y para cima, -Z = Norte). Só o renderizador conhece esta troca. */
const T = (p: Vec3) => new THREE.Vector3(p.x, p.z, -p.y)
const shadeColor = (f?: number) => { const k = 1 - 0.9 * (f ?? 0); return [0.1 * k, 0.2 * k, 0.4 * k] } // sombra escurece o módulo

export type ViewKind = 'top' | 'iso' | 'front'
export interface ViewportHandle { capture: () => string | null; view: (k: ViewKind) => void }

const Viewport3D = forwardRef<ViewportHandle, Props>(function Viewport3D({ sunPos, shade, planes, obstacles, modules, spec, selected, onPick }, ref) {
  const host = useRef<HTMLDivElement>(null)
  const ctx = useRef<Ctx | null>(null)
  const pickRef = useRef(onPick)
  pickRef.current = onPick

  useEffect(() => {
    const el = host.current!
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setClearColor(0x111111)
    const dom = renderer.domElement
    el.appendChild(dom)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000)
    camera.position.set(12, 10, 12)
    const controls = new OrbitControls(camera, dom)
    scene.add(new THREE.AmbientLight(0xffffff, 0.7))
    const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(10, 20, 8); scene.add(sun)
    const content = new THREE.Group(); scene.add(content)
    const render = () => renderer.render(scene, camera) // desenho sob demanda: poupa bateria no celular
    controls.addEventListener('change', render)
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      renderer.setSize(w, h); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix(); render()
    }
    const ro = new ResizeObserver(resize); ro.observe(el); resize()

    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
    const onUp = (e: PointerEvent) => {
      const c = ctx.current
      if (!down || !c || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return // arrastar = girar a câmera, não selecionar
      const r = dom.getBoundingClientRect()
      const rc = new THREE.Raycaster()
      rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      const hit = rc.intersectObjects(c.pickables, false)[0]
      if (!hit) { pickRef.current(null); return }
      if (hit.object.userData.planeId) pickRef.current({ kind: 'plane', id: hit.object.userData.planeId })
      else if (hit.faceIndex != null) { const id = c.moduleIds[Math.floor(hit.faceIndex / 2)]; if (id) pickRef.current({ kind: 'module', id }) }
    }
    dom.addEventListener('pointerdown', onDown); dom.addEventListener('pointerup', onUp)
    ctx.current = { camera, controls, render, content, pickables: [], moduleIds: [], framed: false, renderer, box: null, light: sun }

    return () => {
      ro.disconnect(); dom.removeEventListener('pointerdown', onDown); dom.removeEventListener('pointerup', onUp)
      content.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose() })
      controls.dispose(); renderer.dispose(); el.removeChild(dom); ctx.current = null
    }
  }, [])

  useEffect(() => {
    const c = ctx.current
    if (!c) return
    c.content.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose() })
    c.content.clear(); c.pickables = []; c.moduleIds = []
    const pts: THREE.Vector3[] = []

    for (const p of planes) {
      const cs = planeCorners(p).map(T); pts.push(...cs)
      const g = new THREE.BufferGeometry().setFromPoints(cs); g.setIndex(Array.from({ length: cs.length - 2 }, (_, i) => [0, i + 1, i + 2]).flat()); g.computeVertexNormals()
      const sel = selected?.kind === 'plane' && selected.id === p.id
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: sel ? 0xff8a24 : 0x5a5a5a, side: THREE.DoubleSide }))
      mesh.userData.planeId = p.id
      c.content.add(mesh); c.pickables.push(mesh)
      c.content.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xffffff })))
    }

    if (spec && modules.length) { // todos os módulos numa só malha: poucos draw calls, bom para celular
      const pos: number[] = [], col: number[] = [], idx: number[] = [], edges: number[] = []
      for (const m of modules) {
        const pl = planes.find(x => x.id === m.planeId); if (!pl) continue
        const cs = moduleCorners(pl, m, spec).map(T)
        const base = pos.length / 3, on = selected?.kind === 'module' && selected.id === m.id
        for (const v of cs) { pos.push(v.x, v.y, v.z); col.push(...(on ? [1, 0.54, 0.14] : shadeColor(shade?.[m.id]))) }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
        for (let j = 0; j < 4; j++) { const a = cs[j], b = cs[(j + 1) % 4]; edges.push(a.x, a.y, a.z, b.x, b.y, b.z) }
        c.moduleIds.push(m.id)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      g.setIndex(idx); g.computeVertexNormals()
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }))
      c.content.add(mesh); c.pickables.push(mesh)
      const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3))
      c.content.add(new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0xb8b8b8 })))
    }

    if (obstacles.length) { // obstáculos: pegada em vermelho + contorno amarelo do afastamento (não selecionáveis no 3D)
      const pos: number[] = [], idx: number[] = [], edges: number[] = []
      for (const o of obstacles) {
        const pl = planes.find(x => x.id === o.planeId); if (!pl) continue
        const cs = obstacleCorners(pl, o).map(T), base = pos.length / 3
        for (const v of cs) pos.push(v.x, v.y, v.z)
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
        if ((o.heightM ?? 0) > 0) { // altura: prisma vertical sobre a pegada
          for (const v of cs) pos.push(v.x, v.y + (o.heightM ?? 0), v.z)
          for (let j = 0; j < 4; j++) { const a = base + j, b = base + ((j + 1) % 4); idx.push(a, b, b + 4, a, b + 4, a + 4) }
          idx.push(base + 4, base + 5, base + 6, base + 4, base + 6, base + 7)
        }
        if (o.clearanceM > 0) { const ex = obstacleCorners(pl, o, 0.05, o.clearanceM).map(T); for (let j = 0; j < 4; j++) { const a = ex[j], b = ex[(j + 1) % 4]; edges.push(a.x, a.y, a.z, b.x, b.y, b.z) } }
      }
      const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); og.setIndex(idx); og.computeVertexNormals()
      c.content.add(new THREE.Mesh(og, new THREE.MeshStandardMaterial({ color: 0xd9423a, side: THREE.DoubleSide })))
      if (edges.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3)); c.content.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffd24a }))) }
    }

    const box = new THREE.Box3().setFromPoints(pts.length ? pts : [new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 3, 5)])
    c.box = box
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3())
    const span = Math.ceil(Math.max(size.x, size.z, 6) * 3)
    const grid = new THREE.GridHelper(span, span, 0x444444, 0x2a2a2a); grid.position.set(center.x, 0, center.z)
    c.content.add(grid)
    if (!c.framed && pts.length) { // enquadra a câmera só na primeira vez; depois respeita o que o usuário fez
      const r = Math.max(size.length(), 6)
      c.camera.position.copy(center).add(new THREE.Vector3(r * 0.9, r * 0.7, r * 0.9))
      c.controls.target.copy(center); c.controls.update(); c.framed = true
    }
    if (sunPos) { // luz direcional acompanha o Sol (modelo x Leste, y Norte, z Cima -> Three x, z, -y)
      const az = (sunPos.azimuthDeg * Math.PI) / 180, el = (sunPos.elevationDeg * Math.PI) / 180
      c.light.position.set(Math.cos(el) * Math.sin(az) * 50, Math.sin(el) * 50, -Math.cos(el) * Math.cos(az) * 50)
      c.light.intensity = sunPos.elevationDeg > 0 ? 0.9 : 0.05
    } else { c.light.position.set(10, 20, 8); c.light.intensity = 0.9 }
    c.render()
  }, [planes, obstacles, modules, spec, selected, sunPos, shade])

  useImperativeHandle(ref, () => ({
    capture: () => { const c = ctx.current; if (!c) return null; c.render(); return c.renderer.domElement.toDataURL('image/png') }, // render + leitura no mesmo instante
    view: kind => {
      const c = ctx.current; if (!c || !c.box) return
      const center = c.box.getCenter(new THREE.Vector3()), r = Math.max(c.box.getSize(new THREE.Vector3()).length(), 6)
      const off = kind === 'top' ? new THREE.Vector3(0, r * 1.6, 0.001) : kind === 'front' ? new THREE.Vector3(0, r * 0.35, r * 1.4) : new THREE.Vector3(r * 0.9, r * 0.7, r * 0.9)
      c.camera.position.copy(center).add(off); c.controls.target.copy(center); c.controls.update(); c.render()
    },
  }), [])

  return <div ref={host} className="h-full w-full min-h-[320px] overflow-hidden rounded-lg border border-line" />
})

export default Viewport3D
