import type * as Three from "three"

type ThreeModule = typeof Three

export type CameraFrame = {
  stop: number
  progress: number
  pointerX: number
  pointerY: number
  weights: number
  direction: number
}

const vertexShader = /* glsl */ `
  attribute float order;
  attribute float groupId;
  attribute float signal;
  attribute vec3 scatter;
  uniform float growth, opening, mode, dissolve, fall, mobile, mirror, pixelRatio;
  varying vec3 tint;
  varying float strength;
  varying float square;
  void main() {
    float born = smoothstep(order * .86, order * .86 + .13, growth);
    vec3 p = position * mix(.06, 1., born);
    p.xy *= 1. + opening * .12 * (1. - order);
    p += scatter * dissolve;
    p *= 1. - fall;
    p.xy = mix(p.xy, p.xy * .68 + vec2(sign(scatter.x) * 1.35, sign(scatter.x) * 2.5), mobile * (1. - fall));
    p.x *= mirror;
    vec3 gold = vec3(.92, .73, .40);
    vec3 jade = vec3(.30, .77, .60);
    tint = mix(jade, gold, smoothstep(.12, .9, signal));
    if (mode > .5 && mode < 1.5) tint = signal < .24 ? vec3(.99,.43,.31) : jade;
    if (mode > 1.5 && mode < 2.5) {
      tint = gold;
      if (groupId < 1.) tint = vec3(.34,.83,.68);
      else if (groupId < 2.) tint = vec3(.59,.69,1.);
      else if (groupId < 3.) tint = vec3(1.,.78,.46);
      else if (groupId < 4.) tint = vec3(.98,.53,.58);
      else tint = vec3(.72,.89,.52);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    float relevance = mode > 2.5 ? mix(.55, 2.4, signal * signal) : 1.;
    gl_PointSize = clamp((1.45 + signal * 2.05) * relevance * pixelRatio * 4.5 / max(.4, -mv.z), 1., 10.);
    strength = born * mix(.23, .78, signal);
    strength *= 1. - smoothstep(.78, .99, fall) * step(.00001, order);
    square = dissolve;
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 tint;
  varying float strength, square;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float d = mix(length(p), max(abs(p.x), abs(p.y)), square);
    float a = (1. - smoothstep(.10, 1., d)) * strength;
    if (a < .012) discard;
    gl_FragColor = vec4(tint * (1. + .3 * (1. - d)), a);
  }
`

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (n: number) => {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const goldenAngle = Math.PI * (3 - Math.sqrt(5))

function seededRandom() {
  let seed = 738185
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function makeRosette(T: ThreeModule) {
  const random = seededRandom()
  const total = 48000
  const position = new Float32Array(total * 3)
  const scatter = new Float32Array(total * 3)
  const order = new Float32Array(total)
  const group = new Float32Array(total)
  const signal = new Float32Array(total)
  const wedge = Math.PI / 8
  for (let i = 0; i < total; i++) {
    // A coprime stride keeps the mobile draw range spread across the full star.
    const index = (i * 7919) % total
    const fraction = index / (total - 1)
    const angle = index * goldenAngle
    const sector = Math.floor(angle / wedge)
    const local = angle - sector * wedge
    const outer = sector % 2 === 0 ? 1 : 0.64
    const inner = sector % 2 === 0 ? 0.64 : 1
    const edge =
      (outer * inner * Math.sin(wedge)) /
      (inner * Math.sin(wedge - local) + outer * Math.sin(local))
    const radius = Math.sqrt(fraction) * edge * 2.16
    const petal = index % 8
    const axis = (petal * Math.PI) / 4
    const floret = index % 5 < 2 ? 0.8 : 0
    const curl = Math.floor(index / 8) * goldenAngle + radius * 5
    const curlRadius = Math.sqrt(fraction) * 0.82
    position[i * 3] = mix(
      Math.cos(angle) * radius,
      Math.cos(axis) * 1.32 + Math.cos(curl) * curlRadius,
      floret
    )
    position[i * 3 + 1] = mix(
      Math.sin(angle) * radius,
      Math.sin(axis) * 1.32 + Math.sin(curl) * curlRadius,
      floret
    )
    position[i * 3 + 2] = (random() - 0.5) * (0.13 + radius * 0.19)
    if (i === 0) position.fill(0, 0, 3)
    for (let j = 0; j < 3; j++) scatter[i * 3 + j] = (random() - 0.5) * 5.5
    if (i === 0) scatter.fill(0, 0, 3)
    order[i] = fraction
    group[i] = petal % 5
    signal[i] = random()
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute("position", new T.BufferAttribute(position, 3))
  geometry.setAttribute("scatter", new T.BufferAttribute(scatter, 3))
  geometry.setAttribute("order", new T.BufferAttribute(order, 1))
  geometry.setAttribute("groupId", new T.BufferAttribute(group, 1))
  geometry.setAttribute("signal", new T.BufferAttribute(signal, 1))
  const uniforms = {
    growth: { value: 0 },
    opening: { value: 0 },
    mode: { value: 0 },
    dissolve: { value: 0 },
    fall: { value: 0 },
    mobile: { value: 0 },
    mirror: { value: 1 },
    pixelRatio: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const object = new T.Points(geometry, material)
  object.frustumCulled = false
  return { object, uniforms }
}

function makeBalance(T: ThreeModule) {
  const object = new T.Group()
  const brass = new T.MeshStandardMaterial({
    color: 0xb99552,
    metalness: 0.55,
    roughness: 0.34,
  })
  const enamel = new T.MeshStandardMaterial({
    color: 0x145c48,
    metalness: 0.26,
    roughness: 0.36,
  })
  const filament = new T.MeshStandardMaterial({
    color: 0x695737,
    metalness: 0.25,
    roughness: 0.45,
  })
  function cylinder(
    parent: Three.Object3D,
    top: number,
    bottom: number,
    height: number,
    y: number,
    material = brass
  ) {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(top, bottom, height, 48),
      material
    )
    mesh.position.y = y
    parent.add(mesh)
    return mesh
  }
  cylinder(object, 0.72, 0.83, 0.13, -1.34, enamel)
  cylinder(object, 0.64, 0.72, 0.09, -1.23)
  cylinder(object, 0.1, 0.24, 2.42, 0, enamel)
  cylinder(object, 0.23, 0.21, 0.17, 1.15)
  const pivot = new T.Mesh(new T.SphereGeometry(0.25, 32, 16), brass)
  pivot.position.y = 1.3
  object.add(pivot)
  const beam = new T.Mesh(new T.BoxGeometry(3.9, 0.11, 0.16), brass)
  beam.position.y = 1.3
  object.add(beam)
  const linkGeometry = new T.TorusGeometry(0.035, 0.009, 5, 10)
  const pans = [-1, 1].map((side) => {
    const pan = new T.Group()
    object.add(pan)
    const bowl = new T.Mesh(
      new T.LatheGeometry(
        [
          new T.Vector2(0, -0.12),
          new T.Vector2(0.38, -0.105),
          new T.Vector2(0.58, -0.045),
          new T.Vector2(0.67, 0.05),
          new T.Vector2(0.67, 0.077),
          new T.Vector2(0.56, -0.008),
          new T.Vector2(0.34, -0.066),
          new T.Vector2(0, -0.07),
        ],
        56
      ),
      brass
    )
    pan.add(bowl)
    const rim = new T.Mesh(new T.TorusGeometry(0.67, 0.025, 10, 56), enamel)
    rim.rotation.x = Math.PI / 2
    rim.position.y = 0.065
    pan.add(rim)
    const chains = new T.InstancedMesh(linkGeometry, filament, 3 * 23)
    chains.frustumCulled = false
    pan.add(chains)
    const weight = cylinder(pan, 0.26, 0.32, 0.25, 0.12, enamel)
    const cap = cylinder(pan, 0.13, 0.15, 0.09, 0.28)
    return { side, pan, chains, weight, cap }
  })
  const link = new T.Object3D()
  function pose(tilt: number, count: number, drop: number, direction: number) {
    beam.rotation.z = tilt
    for (const { side, pan, chains, weight, cap } of pans) {
      pan.position.set(
        side * 1.81 * Math.cos(tilt),
        0.02 + side * 1.81 * Math.sin(tilt),
        0
      )
      for (let wire = 0; wire < 3; wire++) {
        const angle = (wire * 2 * Math.PI) / 3 + 0.23
        for (let k = 0; k < 23; k++) {
          const t = k / 22
          link.position.set(
            Math.cos(angle) * 0.58 * (1 - t),
            0.08 + t * 1.2,
            Math.sin(angle) * 0.58 * (1 - t)
          )
          link.rotation.set(
            t * 0.17,
            ((k % 2) * Math.PI) / 2 + angle,
            Math.cos(angle) * 0.38
          )
          link.updateMatrix()
          chains.setMatrixAt(wire * 23 + k, link.matrix)
        }
      }
      chains.instanceMatrix.needsUpdate = true
      weight.visible = cap.visible = side === -direction && count > 0
      weight.position.y = 0.11 + drop
      cap.position.y = 0.28 + drop
      weight.scale.x = weight.scale.z =
        1 + Math.min(3, Math.max(0, count - 1)) * 0.1
    }
  }
  return { object, pose, pans, pivot }
}

export function mountScene(
  T: ThreeModule,
  host: HTMLDivElement,
  read: () => CameraFrame,
  intro: (value: number) => void,
  failed: () => void
) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  })
  renderer.setClearColor(0x000000, 0)
  renderer.domElement.setAttribute("aria-hidden", "true")
  host.append(renderer.domElement)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(42, 1, 0.06, 60)
  const rosette = makeRosette(T)
  const balance = makeBalance(T)
  scene.add(rosette.object, balance.object)
  scene.add(new T.HemisphereLight(0xfff5dd, 0x809bab, 2.2))
  const key = new T.DirectionalLight(0xfff8e5, 3)
  key.position.set(-3, 5, 4)
  scene.add(key)
  const counterLight = new T.DirectionalLight(0x9ecdd9, 2)
  counterLight.position.set(3, 1, -3)
  scene.add(counterLight)

  const projected = new T.Vector3()
  let width = 1,
    height = 1,
    phone = false
  let visible = true,
    stopped = false,
    frame = 0
  let last = 0,
    elapsed = 0,
    lastCount = 0,
    dropAge = 1,
    tilt = 0,
    balanceAge = 0
  let previousStop = 0
  let introValue = -1
  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    phone = width < 640
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    rosette.object.geometry.setDrawRange(0, phone ? 20000 : 48000)
    rosette.uniforms.pixelRatio.value = ratio
  }
  function positionTag(name: string, point: Three.Vector3) {
    point.project(camera)
    host.parentElement?.style.setProperty(
      `--${name}-x`,
      `${(point.x + 1) * 50}%`
    )
    host.parentElement?.style.setProperty(
      `--${name}-y`,
      `${(1 - point.y) * 50}%`
    )
  }
  function tick(now: number) {
    frame = 0
    if (stopped || !visible || document.hidden) return
    const dt = last ? Math.min(0.16, (now - last) / 1000) : 0
    last = now
    elapsed += dt
    const { stop, progress: p, pointerX, pointerY, weights, direction } = read()
    if (stop === 0 && previousStop === 6 && p < 0.04) elapsed = 0
    if (stop === 1 && previousStop !== 1) {
      balanceAge = 0
      tilt = direction * 0.15
    }
    previousStop = stop
    const start = stop === 0 ? ease(elapsed / 1.7) : 1
    const counter = Math.round(start * 100)
    if (introValue !== counter) {
      introValue = counter
      intro(counter)
    }
    if (lastCount !== weights) {
      lastCount = weights
      dropAge = weights > 0 ? 0 : 1
    }
    dropAge = Math.min(1, dropAge + dt * 2.6)
    const approach = stop === 0 ? ease((p - 0.38) / 0.62) : 0
    const intoPivot = stop === 1 ? ease((p - 0.55) / 0.45) : 0
    const balanceSide = phone ? 0 : direction * (width >= 1100 ? 1.42 : 0.62)
    const entry = stop === 5 ? ease(p / 0.66) : 0
    const out = stop === 6 ? ease((p - 0.34) / 0.58) : 0
    const fall = stop === 6 ? ease((p - 0.68) / 0.31) : 0
    const landscapeDistance =
      camera.aspect < 1.1 ? 6.8 / Math.max(0.6, camera.aspect) : 6.8
    camera.position.set(
      stop === 0 ? direction * approach * 1.11 : balanceSide * intoPivot,
      stop === 0 ? approach * 0.9 : stop === 1 ? 0.45 + intoPivot * 0.83 : 0,
      stop === 0
        ? mix(landscapeDistance, 0.74, approach)
        : stop === 1
          ? mix(phone ? 8.4 : 6.8, 0.83, intoPivot)
          : landscapeDistance
    )
    camera.lookAt(
      camera.position.x,
      stop === 1 ? intoPivot * 0.8 : camera.position.y,
      0
    )
    rosette.object.visible = stop !== 1
    balance.object.visible = stop === 1
    const u = rosette.uniforms
    u.growth.value = start
    u.opening.value =
      stop === 0 ? ease((elapsed - 1) / 0.8) : stop === 6 ? 1 - fall : 0
    u.mode.value = stop >= 2 && stop <= 4 ? stop - 1 : 0
    u.dissolve.value = out
    u.fall.value = fall
    u.mobile.value = phone && stop !== 6 ? 1 - approach : 0
    u.mirror.value = direction
    rosette.object.scale.setScalar(stop === 5 ? mix(1.15, 1.8, entry) : 1)
    rosette.object.position.x = !phone
      ? direction *
        (stop === 0 ? mix(0.68, 0, approach) : stop >= 2 && stop <= 4 ? 1.1 : 0)
      : 0
    rosette.object.rotation.set(
      stop === 5
        ? Math.sin(entry * Math.PI) * 0.55
        : pointerY * 0.055 * (1 - approach),
      pointerX * 0.085 * (1 - approach),
      stop === 5
        ? direction * entry * Math.PI * 4
        : stop === 0
          ? approach * 0.26
          : 0
    )
    if (stop === 1) {
      balanceAge += dt
      const introTilt =
        direction * 0.15 * (1 - ease((balanceAge - 0.24) / 0.32))
      tilt = mix(
        tilt,
        introTilt + direction * Math.min(weights, 4) * 0.065,
        1 - Math.exp(-dt * 8)
      )
      balance.object.rotation.y = pointerX * 0.24
      balance.object.rotation.x = pointerY * 0.09
      balance.object.position.set(balanceSide, phone ? -0.38 : -0.14, 0)
      balance.object.scale.setScalar(phone ? 0.55 : width >= 1100 ? 0.78 : 0.76)
      key.intensity =
        3 + 1.4 * Math.sin(Math.PI * ease((balanceAge - 0.32) / 0.27))
      balance.pose(tilt, weights, (1 - ease(dropAge)) * 2.2, direction)
      camera.updateMatrixWorld()
      balance.object.updateMatrixWorld(true)
      for (const { pan, side } of balance.pans) {
        pan.getWorldPosition(projected)
        positionTag(side === -direction ? "debit" : "credit", projected)
      }
    }
    if (stop >= 2 && stop <= 4) {
      camera.updateMatrixWorld()
      rosette.object.updateMatrixWorld(true)
      for (let i = 0; i < 3; i++) {
        const angle = 0.65 + (i * Math.PI * 2) / 3 + (stop - 2) * 0.37
        projected.set(
          Math.cos(angle) * 1.29 * direction,
          Math.sin(angle) * 1.29,
          0
        )
        rosette.object.localToWorld(projected)
        positionTag(`note${i}`, projected)
      }
    }
    renderer.render(scene, camera)
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    if (visible && !document.hidden && !stopped) {
      if (!frame) {
        last = 0
        frame = requestAnimationFrame(tick)
      }
    } else if (frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  observer.observe(host)
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host)
  document.addEventListener("visibilitychange", sync)
  const lost = (event: Event) => {
    event.preventDefault()
    failed()
  }
  renderer.domElement.addEventListener("webglcontextlost", lost)
  resize()
  sync()

  return () => {
    stopped = true
    sync()
    observer.disconnect()
    resizeObserver.disconnect()
    document.removeEventListener("visibilitychange", sync)
    renderer.domElement.removeEventListener("webglcontextlost", lost)
    const geometries = new Set<Three.BufferGeometry>()
    const materials = new Set<Three.Material>()
    scene.traverse((object) => {
      if (object instanceof T.Mesh || object instanceof T.Points) {
        geometries.add(object.geometry)
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material])
          materials.add(material)
      }
      if (object instanceof T.InstancedMesh) object.dispose()
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
}
