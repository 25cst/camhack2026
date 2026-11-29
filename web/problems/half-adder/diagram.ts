import { findWire, parseSignal, setOutput, setWire, type DiagramScript } from '../../src/diagram/api'

// Inputs A and B on the left, one gate per file, SUM and CARRY on the right.
// A gate shows its output with  send "http://diagram/wire/sum/" .. reg

const script: DiagramScript = {
  layout({ inputs }) {
    const diagram = {
      nodes: [
        { id: 'A', x: 0, y: 20, shape: 'input' as const },
        { id: 'B', x: 0, y: 100, shape: 'input' as const },
        { id: 'xor.echo', x: 140, y: 14 },
        { id: 'and.echo', x: 140, y: 94 },
        { id: 'SUM', x: 280, y: 20, shape: 'output' as const },
        { id: 'CARRY', x: 280, y: 100, shape: 'output' as const },
      ],
      wires: [
        { from: 'A', to: 'xor.echo', input: 0, bend: 70 },
        { from: 'A', to: 'and.echo', input: 0, bend: 70 },
        { from: 'B', to: 'xor.echo', input: 1, bend: 105 },
        { from: 'B', to: 'and.echo', input: 1, bend: 105 },
        { id: 'sum', from: 'xor.echo', to: 'SUM' },
        { id: 'carry', from: 'and.echo', to: 'CARRY' },
      ],
    }

    // Light the input pins from the test case, e.g. messages = [1,0].
    const bits = (inputs.messages ?? '').match(/[01]/g) ?? []
    setOutput(diagram, 'A', bits[0] ? parseSignal(bits[0]) : null)
    setOutput(diagram, 'B', bits[1] ? parseSignal(bits[1]) : null)
    return diagram
  },

  // http://diagram/wire/<id>/<0|1>
  onRequest(diagram, { path }) {
    const [kind, id, value] = path
    if (kind !== 'wire' || id === undefined) throw new Error(`expected /wire/<id>/<value>, got /${path.join('/')}`)
    const wire = findWire(diagram, id)
    if (!wire) throw new Error(`there's no wire ${JSON.stringify(id)}`)
    setWire(diagram, wire, parseSignal(value ?? ''))
    return 0 // the gate receives 0 back, like any send reply
  },
}

export default script
