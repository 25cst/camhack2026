import { parseSignal, setWire, type Diagram, type DiagramNode, type DiagramWire, type DiagramScript } from '../../src/diagram/api'

// A synchronous 4-bit counter: four D flip-flops, and the gates that work out
// each one's next bit. Bit i flips on a tick when every bit below it is 1:
//   D0 = NOT Q0,  D1 = Q1 XOR Q0,  D2 = Q2 XOR (Q0 AND Q1),  D3 = Q3 XOR (Q0 AND Q1 AND Q2)
//
// Nodes light up their nets with  send "http://diagram/wire/<net>/<0|1>",
// and the display shows the count with  send "http://diagram/count/<n>".

/** Left edge of bit i's column: its gate, then its flip-flop. */
const col = (i: number) => 60 + 260 * i
/** Where bit i's Q output branches, just right of its flip-flop. */
const junction = (i: number) => col(i) + 152
/** Heights of a two-input gate's ports, and of the feedback wires and clock line. */
const TOP = 133.33
const BOTTOM = 146.67
const FEEDBACK = 190
const CLOCK = 215

const script: DiagramScript = {
  layout() {
    const nodes: DiagramNode[] = [
      { id: 'clock.echo', x: -100, y: 195, shape: 'box', inputs: 0 },
      { id: 'and1.echo', x: 492, y: 40, shape: 'and' },
      { id: 'and2.echo', x: 752, y: 40, shape: 'and' },
      { id: 'display.echo', x: -100, y: 110, shape: 'box', inputs: 0 },
    ]
    const wires: DiagramWire[] = []
    for (let i = 0; i < 4; i++) {
      const x = col(i)
      const j = junction(i)
      const gate = i === 0 ? 'not0.echo' : `xor${i}.echo`
      const dff = `dff${i}.echo`
      nodes.push(
        { id: gate, x, y: 120, shape: i === 0 ? 'not' : 'xor' },
        { id: dff, x: x + 80, y: 120, shape: 'box' },
        { id: `Q${i}`, x: j + 12, y: 236, shape: 'output' },
      )
      wires.push(
        { id: `d${i}`, from: gate, to: dff, input: 0 },
        { id: 'clk', from: 'clock.echo', to: dff, input: 1, points: [[x + 66, CLOCK], [x + 66, BOTTOM]] },
        { id: `q${i}`, from: dff, to: `Q${i}`, points: [[j, 140], [j, 250]] },
        // Back into its own gate: the NOT's only input, an XOR's lower one.
        {
          id: `q${i}`,
          from: dff,
          to: gate,
          input: i === 0 ? 0 : 1,
          points: [[j, 140], [j, FEEDBACK], [x - 14, FEEDBACK], [x - 14, i === 0 ? 140 : BOTTOM]],
        },
      )
    }
    wires.push(
      // The carries: C1 = Q0, C2 = Q0 AND Q1, C3 = C2 AND Q2, into each XOR's upper input.
      { id: 'q0', from: 'dff0.echo', to: 'xor1.echo', input: 0, points: [[junction(0), 140], [junction(0), TOP]] },
      { id: 'q0', from: 'dff0.echo', to: 'and1.echo', input: 0, points: [[junction(0), 140], [junction(0), 53.33]] },
      { id: 'q1', from: 'dff1.echo', to: 'and1.echo', input: 1, points: [[junction(1), 140], [junction(1), 66.67]] },
      { id: 'c2', from: 'and1.echo', to: 'xor2.echo', input: 0, points: [[560, 60], [560, TOP]] },
      { id: 'c2', from: 'and1.echo', to: 'and2.echo', input: 0, points: [[560, 60], [560, 53.33]] },
      { id: 'q2', from: 'dff2.echo', to: 'and2.echo', input: 1, points: [[junction(2), 140], [junction(2), 66.67]] },
      { id: 'c3', from: 'and2.echo', to: 'xor3.echo', input: 0, points: [[820, 60], [820, TOP]] },
    )
    return { nodes, wires }
  },

  // http://diagram/wire/<net>/<0|1>, or http://diagram/count/<n>
  onRequest(diagram: Diagram, { path }) {
    const [kind, id, value] = path
    if (kind === 'wire' && id !== undefined) {
      const net = diagram.wires.filter((w) => w.id === id)
      if (net.length === 0) throw new Error(`there's no net ${JSON.stringify(id)}`)
      const signal = parseSignal(value ?? '')
      for (const wire of net) setWire(diagram, wire, signal)
      // The box driving it shows the value too: a flip-flop's Q, the clock's level.
      const driver = diagram.nodes.find((n) => n.id === net[0].from)
      if (driver?.shape === 'box') driver.value = signal
      return 0
    }
    if (kind === 'count' && id !== undefined) {
      const count = Number(id)
      const display = diagram.nodes.find((n) => n.id === 'display.echo')
      if (display) display.label = `${count.toString(2).padStart(4, '0')} = ${count}`
      return 0
    }
    throw new Error(`expected /wire/<net>/<value> or /count/<n>, got /${path.join('/')}`)
  },
}

export default script
