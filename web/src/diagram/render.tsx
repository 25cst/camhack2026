import type { ReactNode } from 'react'
import { shapeFromName, type Diagram, type DiagramNode, type DiagramWire, type Shape, type Signal } from './api'

// Colours follow logic-simulator convention: bright = 1, dark = 0, grey = unknown.
const STROKE = '#d4d4d4'
const FILL = '#262626'
const signalColor: Record<'1' | '0' | 'null', string> = { '1': '#2cbb5d', '0': '#1f5f36', null: '#6b6b6b' }
const colorOf = (value: Signal | undefined) => signalColor[String(value ?? null) as keyof typeof signalColor]

const GATE_H = 40
const PIN = 28
const BUBBLE_R = 4

type Point = [number, number]

interface Geometry {
  width: number
  height: number
  /** Local coordinates of each input port. */
  inputs: Point[]
  output: Point | null
  body: ReactNode
}

/** x of the concave back of an OR-style gate at height y. */
const orBack = (y: number, x0 = 0) => {
  const t = y / GATE_H
  return x0 + 24 * t * (1 - t)
}

function portYs(count: number, height: number): number[] {
  return Array.from({ length: count }, (_, i) => (height * (i + 1)) / (count + 1))
}

function geometry(node: DiagramNode, shape: Shape): Geometry {
  const stroke = { stroke: STROKE, strokeWidth: 2, fill: FILL, strokeLinejoin: 'round' as const }
  const defaultInputs = shape === 'input' ? 0 : shape === 'not' || shape === 'buf' || shape === 'output' ? 1 : 2
  const ys = portYs(node.inputs ?? defaultInputs, shape === 'input' || shape === 'output' ? PIN : GATE_H)
  const bubble = shape === 'nand' || shape === 'nor' || shape === 'xnor' || shape === 'not'

  let width: number
  let inputs: Point[]
  let body: ReactNode
  switch (shape) {
    case 'and':
    case 'nand':
      width = 45
      inputs = ys.map((y) => [0, y])
      body = <path d="M0 0H25A20 20 0 0 1 25 40H0Z" {...stroke} />
      break
    case 'or':
    case 'nor':
      width = 48
      inputs = ys.map((y) => [orBack(y), y])
      body = <path d="M0 0Q12 20 0 40Q30 40 48 20Q30 0 0 0Z" {...stroke} />
      break
    case 'xor':
    case 'xnor':
      width = 56
      inputs = ys.map((y) => [orBack(y), y])
      body = (
        <>
          <path d="M8 0Q20 20 8 40Q38 40 56 20Q38 0 8 0Z" {...stroke} />
          <path d="M0 0Q12 20 0 40" {...stroke} fill="none" />
        </>
      )
      break
    case 'not':
    case 'buf':
      width = 36
      inputs = ys.map((y) => [0, y])
      body = <path d="M0 0L36 20L0 40Z" {...stroke} />
      break
    case 'input':
    case 'output': {
      const fill = node.value === undefined ? FILL : colorOf(node.value)
      return {
        width: PIN,
        height: PIN,
        inputs: ys.map((y) => [0, y]),
        output: shape === 'input' ? [PIN, PIN / 2] : null,
        body: (
          <>
            <rect width={PIN} height={PIN} rx={shape === 'input' ? 4 : PIN / 2} {...stroke} fill={fill} />
            {node.value != null && (
              <text x={PIN / 2} y={PIN / 2} dy="0.35em" textAnchor="middle" fill="#fff" fontSize={13} fontWeight={600}>
                {node.value}
              </text>
            )}
          </>
        ),
      }
    }
    case 'box':
      width = 60
      inputs = ys.map((y) => [0, y])
      body = (
        <>
          <rect width={60} height={GATE_H} rx={4} {...stroke} />
          {node.value != null && (
            <text x={30} y={20} dy="0.35em" textAnchor="middle" fill={colorOf(node.value)} fontSize={13} fontWeight={600}>
              {node.value}
            </text>
          )}
        </>
      )
      break
  }

  if (bubble) {
    body = (
      <>
        {body}
        <circle cx={width + BUBBLE_R} cy={GATE_H / 2} r={BUBBLE_R} {...stroke} />
      </>
    )
    width += BUBBLE_R * 2
  }
  return { width, height: GATE_H, inputs, output: [width, GATE_H / 2], body }
}

interface Placed {
  node: DiagramNode
  shape: Shape
  geo: Geometry
}

function place(diagram: Diagram): Map<string, Placed> {
  const out = new Map<string, Placed>()
  for (const node of diagram.nodes) {
    const shape = node.shape ?? shapeFromName(node.id)
    out.set(node.id, { node, shape, geo: geometry(node, shape) })
  }
  return out
}

interface Route {
  d: string
  /** Where the wire first turns; marked with a dot when several wires leave the same node. */
  fork: Point | null
}

function route(wire: DiagramWire, placed: Map<string, Placed>): Route | null {
  const from = placed.get(wire.from)
  const to = placed.get(wire.to)
  if (!from?.geo.output || !to) return null
  const port = to.geo.inputs[wire.input ?? 0]
  if (!port) return null
  const [x1, y1] = [from.node.x + from.geo.output[0], from.node.y + from.geo.output[1]]
  const [x2, y2] = [to.node.x + port[0], to.node.y + port[1]]

  if (wire.points) {
    const d = `M${x1} ${y1}` + wire.points.map(([x, y]) => `L${x} ${y}`).join('') + `L${x2} ${y2}`
    return { d, fork: wire.points[0] ?? null }
  }
  if (x2 - x1 >= 16) {
    const mx = wire.bend ?? Math.round((x1 + x2) / 2)
    return { d: `M${x1} ${y1}H${mx}V${y2}H${x2}`, fork: [mx, y1] }
  }
  // Feedback wire: go out, under both nodes, and back in from the left.
  const below = Math.max(from.node.y + from.geo.height, to.node.y + to.geo.height) + 16
  return { d: `M${x1} ${y1}H${x1 + 10}V${below}H${x2 - 10}V${y2}H${x2}`, fork: [x1 + 10, y1] }
}

function labelOf({ node, shape, geo }: Placed): ReactNode {
  const text = node.label ?? node.id
  if (!text) return null
  const common = { fill: 'rgb(255 255 255 / 0.6)', fontSize: 11, fontFamily: 'var(--font-mono)' }
  if (shape === 'input') return <text x={-8} y={geo.height / 2} dy="0.35em" textAnchor="end" {...common}>{text}</text>
  if (shape === 'output') return <text x={geo.width + 8} y={geo.height / 2} dy="0.35em" {...common}>{text}</text>
  return <text x={geo.width / 2} y={geo.height + 14} textAnchor="middle" {...common}>{text}</text>
}

/** Bounding box of everything, with room for labels. */
function bounds(placed: Map<string, Placed>): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { node, shape, geo } of placed.values()) {
    // Monospace labels at 11px are about 7 units per character.
    const labelW = (node.label ?? node.id).length * 7 + 8
    x0 = Math.min(x0, node.x - (shape === 'input' ? labelW : 0))
    x1 = Math.max(x1, node.x + geo.width + (shape === 'output' ? labelW : 0))
    y0 = Math.min(y0, node.y)
    y1 = Math.max(y1, node.y + geo.height + 24)
  }
  if (x0 === Infinity) return [0, 0, 100, 100]
  const pad = 16
  return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2]
}

interface Props {
  diagram: Diagram
  /** Node ids that can be clicked (the player's files). */
  clickable: Set<string>
  highlighted: string | null
  onNodeClick(id: string): void
}

export function DiagramSvg({ diagram, clickable, highlighted, onNodeClick }: Props) {
  const placed = place(diagram)
  const [vx, vy, vw, vh] = bounds(placed)
  const routes = diagram.wires.map((wire) => route(wire, placed))
  const fanOut = new Map<string, number>()
  for (const w of diagram.wires) fanOut.set(w.from, (fanOut.get(w.from) ?? 0) + 1)

  return (
    <svg
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      // Scale to fit, but don't blow a small circuit up past 2×.
      style={{ maxWidth: vw * 2, maxHeight: vh * 2 }}
      className="h-full w-full"
      role="img"
      aria-label="Circuit diagram"
    >
      {diagram.wires.map((wire, i) => {
        const r = routes[i]
        if (!r) return null
        const color = wire.color ?? colorOf(wire.value)
        return (
          <g key={i}>
            <path d={r.d} fill="none" stroke={color} strokeWidth={wire.value === 1 ? 3 : 2} strokeLinejoin="round" />
            {r.fork && (fanOut.get(wire.from) ?? 0) > 1 && <circle cx={r.fork[0]} cy={r.fork[1]} r={3.5} fill={color} />}
          </g>
        )
      })}
      {[...placed.values()].map((p) => {
        const isFile = clickable.has(p.node.id)
        return (
          <g
            key={p.node.id}
            transform={`translate(${p.node.x} ${p.node.y})`}
            onClick={isFile ? () => onNodeClick(p.node.id) : undefined}
            // Like the file tabs: the open file is at full strength, the others dimmed.
            className={
              isFile ? `cursor-pointer ${p.node.id === highlighted ? '' : 'opacity-60 hover:opacity-100'}` : undefined
            }
          >
            {isFile && <title>Open {p.node.id}</title>}
            {p.geo.body}
            {labelOf(p)}
          </g>
        )
      })}
    </svg>
  )
}
