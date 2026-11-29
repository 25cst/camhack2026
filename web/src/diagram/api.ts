// The API a problem's diagram script (problems/<slug>/diagram.ts) is written
// against. See problems/README.md for a walkthrough.

import type { SourceFile } from '../runner/protocol'

export type { SourceFile }

/** A wire's or node's logic level. null = unknown / not driven yet. */
export type Signal = 0 | 1 | null

export type GateShape = 'and' | 'or' | 'xor' | 'nand' | 'nor' | 'xnor' | 'not' | 'buf'
/** `box` is a plain labelled rectangle; `input`/`output` are the circuit's pins. */
export type Shape = GateShape | 'box' | 'input' | 'output'

export interface DiagramNode {
  /** Use the file name for nodes that are files: clicking them opens the file. */
  id: string
  /** Top-left corner, in diagram units (a gate is about 50 × 40). */
  x: number
  y: number
  /** Defaults to the gate named by the id (`and.txt` → `and`), else `box`. */
  shape?: Shape
  /** Number of input ports. Defaults to 1 for not/buf/output, 0 for input, else 2. */
  inputs?: number
  /** Text under the node (beside it for pins). Defaults to the id; '' hides it. */
  label?: string
  /** Shown on pins and boxes. */
  value?: Signal
}

export interface DiagramWire {
  /** Optional name, so requests can address the wire (see `findWire`). */
  id?: string
  /** Node id whose output the wire starts at. */
  from: string
  /** Node id whose input the wire ends at. */
  to: string
  /** Which input port of `to`, from the top. Default 0. */
  input?: number
  value?: Signal
  /** Overrides the colour picked from `value`. Any CSS colour. */
  color?: string
  /**
   * By default a wire runs right, turns at x = `bend` (halfway if omitted),
   * then runs to the port. Give wires leaving the same node different bends
   * so their vertical runs don't overlap.
   */
  bend?: number
  /** Corner points between the two ports, replacing the default route. */
  points?: [number, number][]
}

export interface Diagram {
  nodes: DiagramNode[]
  wires: DiagramWire[]
}

export interface LayoutContext {
  /** The player's current files, in editor order. */
  files: SourceFile[]
  /** Inputs of the test case being drawn: the one selected, or the one running. */
  inputs: Record<string, string>
}

/** The host nodes SEND to, e.g. `SEND "http://diagram/wire/3/" ++ REG`. */
export const DIAGRAM_HOST = 'diagram'

/** A request a node sent to http://diagram/... while a test case ran. */
export interface DiagramRequest {
  /** The full URL, e.g. `http://diagram/wire/3/1?x=2`. */
  url: string
  /** Decoded path segments, empty ones dropped: `['wire', '3', '1']`. */
  path: string[]
  /** `{ x: '2' }` */
  query: Record<string, string>
  /** The file that sent it, when the engine knows; otherwise null. */
  node: string | null
}

export interface DiagramScript {
  /**
   * Build the diagram. The page calls it to draw the current files; during a
   * run it's called once per test case, before the case starts.
   */
  layout(context: LayoutContext): Diagram
  /**
   * Handle one request during a run, in the order they were sent. Mutate the
   * diagram to change what's drawn. The number returned is the response the
   * node receives (as a message, like any SEND); nothing returned means 0.
   * Throwing fails the request, which is a runtime error in the node.
   */
  onRequest?(diagram: Diagram, request: DiagramRequest): number | void
}

const gates = new Set<string>(['and', 'or', 'xor', 'nand', 'nor', 'xnor', 'not', 'buf'])

/** `and.txt` → `and`, `gates/XOR.txt` → `xor`, `adder.txt` → `box`. */
export function shapeFromName(name: string): Shape {
  const base = name.slice(name.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '').toLowerCase()
  return gates.has(base) ? (base as GateShape) : 'box'
}

/** `1`/`true`/`high` → 1, `0`/`false`/`low` → 0, anything else → null. */
export function parseSignal(message: string): Signal {
  const m = message.trim().toLowerCase()
  if (m === '1' || m === 'true' || m === 'high') return 1
  if (m === '0' || m === 'false' || m === 'low') return 0
  return null
}

/** A wire by `id`, or by its position in `diagram.wires` when given a number or digits. */
export function findWire(diagram: Diagram, idOrIndex: string | number): DiagramWire | undefined {
  const byId = diagram.wires.find((w) => w.id !== undefined && w.id === String(idOrIndex))
  if (byId) return byId
  const i = typeof idOrIndex === 'number' ? idOrIndex : /^\d+$/.test(idOrIndex) ? Number(idOrIndex) : -1
  return diagram.wires[i]
}

/** Set a wire's value, and the value of the output pin it ends at, if any. */
export function setWire(diagram: Diagram, wire: DiagramWire, value: Signal) {
  wire.value = value
  const target = diagram.nodes.find((n) => n.id === wire.to)
  if (target?.shape === 'output') target.value = value
}

/** Set a node's value, every wire leaving it, and any output pins those wires reach. */
export function setOutput(diagram: Diagram, node: string, value: Signal) {
  for (const n of diagram.nodes) if (n.id === node) n.value = value
  for (const w of diagram.wires) if (w.from === node) setWire(diagram, w, value)
}
