// Highlighting and completion rules for the editor.
//
// Follows the parser in runtime/src/parser/. Once there is a real grammar,
// swap the tokenizer in ./index.ts for a Lezer grammar and keep the completion
// metadata.

export interface Word {
  label: string
  /** Short hint shown next to the completion. */
  detail?: string
  /** Longer description shown in the completion info panel. */
  info?: string
  /** CodeMirror snippet template, e.g. 'IF ${cond} {\n\t${}\n}'. */
  snippet?: string
}

export interface LanguageDefinition {
  /** Internal name for the CodeMirror language. */
  name: string
  lineComment: string
  /** Statement keywords. Suggested at the start of a statement. */
  statements: Word[]
  /**
   * Statements that start with a builtin, like `reg = …`. Suggested at the
   * start of a statement, but highlighted as the builtin.
   */
  assignments: Word[]
  /** Control-flow keywords, highlighted differently from statements. */
  control: Word[]
  /** Built-in values usable inside expressions. */
  builtins: Word[]
  /** Procedures with special meaning to the runtime. */
  specialProcedures: Word[]
  /** Matches a procedure definition line; group 1 is the name. */
  procedureDefinition: RegExp
  /** Text before the cursor that means "a procedure name goes here". */
  procedureReference: RegExp
  /** Matches a constant declaration line; group 1 is the name, group 2 the value. */
  constantDefinition: RegExp
  operators: RegExp
}

export const language: LanguageDefinition = {
  name: 'Lang',
  lineComment: '#',

  statements: [
    {
      label: 'send',
      detail: 'statement',
      info: 'send <string>\n\nGET the URL. The reply, a number, arrives later as a message.\nParts are joined with `..`: send "http://example.com/?n=" .. reg',
    },
    {
      label: 'print',
      detail: 'statement',
      info: 'print <string>\n\nWrite one line of output, which is what the judge checks.\nParts are joined with `..`: print "sum: " .. reg',
    },
    {
      label: 'debug',
      detail: 'statement',
      info: 'debug <string>\n\nWrite a line to the Debug output, which the judge ignores.\nParts are joined with `..`: debug "reg is " .. reg',
    },
    { label: 'invoke', detail: 'statement', info: 'invoke <procedure>\n\nRun another procedure.' },
    {
      label: 'const',
      detail: 'declaration',
      info: 'const NAME = <value>\n\nA value worked out once before the program starts, outside any procedure. It can use other constants but not reg or recv.',
      snippet: 'const ${NAME} = ${}',
    },
  ],

  assignments: [{ label: 'reg', detail: 'assign', info: 'reg = <number>\n\nWrite the register.', snippet: 'reg = ${}' }],

  control: [
    {
      label: 'if',
      detail: 'statement',
      info: 'if <condition> { ... }\n\nRun the block when the condition is non-zero.',
      snippet: 'if ${condition} {\n\t${}\n}',
    },
    { label: 'else', detail: 'keyword', snippet: 'else {\n\t${}\n}' },
  ],

  builtins: [
    { label: 'recv', detail: 'number', info: 'Take the next message from the queue, waiting if it is empty.' },
    {
      label: 'reg',
      detail: 'number',
      info: 'The register. Read it in an expression, or write it with `reg = <number>`.',
    },
  ],

  specialProcedures: [
    {
      label: 'on_start',
      detail: 'procedure',
      info: 'Runs once, the first time the program is executed.',
      snippet: 'on_start {\n\t${}\n}',
    },
    {
      label: 'on_message',
      detail: 'procedure',
      info: 'Runs whenever the message queue is non-empty.',
      snippet: 'on_message {\n\t${}\n}',
    },
  ],

  procedureDefinition: /^\s*([A-Za-z_]\w*)\s*\{/,
  procedureReference: /\binvoke\s+\w*$/,
  constantDefinition: /^\s*const\s+([A-Za-z_]\w*)\s*=\s*(.*?)\s*(?:#.*)?$/,
  operators: /^(?:\.\.|==|!=|<=|>=|[-+*/<>=])/,
}
