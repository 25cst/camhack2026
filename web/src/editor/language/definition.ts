// Highlighting and completion rules for the editor.
//
// PLACEHOLDER: the language syntax hasn't been designed yet. These rules are
// guessed from the runtime's AST (runtime/src/definitions.rs) so the editor
// has something to show. Edit this file as the syntax firms up; once there is
// a real grammar, swap the tokenizer in ./index.ts for a Lezer grammar and keep
// the completion metadata.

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
  operators: RegExp
}

export const language: LanguageDefinition = {
  name: 'Lang',
  lineComment: '//',

  statements: [
    { label: 'STORE', detail: 'statement', info: 'STORE <number>\n\nWrite a value to the register.' },
    {
      label: 'PRINT',
      detail: 'statement',
      info: 'PRINT <string>\n\nWrite a line of output. Your output is every line printed, in order.',
    },
    {
      label: 'SEND',
      detail: 'statement',
      info: 'SEND <string>\n\nHTTP GET the URL. The response body comes back as a message; replies can arrive in any order.',
    },
    { label: 'INVOKE', detail: 'statement', info: 'INVOKE <procedure>\n\nRun another procedure.' },
  ],

  control: [
    {
      label: 'IF',
      detail: 'statement',
      info: 'IF <condition> { ... }\n\nRun the block when the condition is non-zero.',
      snippet: 'IF ${condition} {\n\t${}\n}',
    },
    { label: 'ELSE', detail: 'keyword', snippet: 'ELSE {\n\t${}\n}' },
  ],

  builtins: [
    { label: 'RECV', detail: 'number', info: 'Take the next message from the queue, waiting if it is empty.' },
    { label: 'REG', detail: 'number', info: 'The value currently in the register.' },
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
  procedureReference: /\bINVOKE\s+\w*$/,
  operators: /^(?:\+\+|<<|>>|==|!=|<=|>=|&&|\|\||[-+*/%&|^~!<>=])/,
}
