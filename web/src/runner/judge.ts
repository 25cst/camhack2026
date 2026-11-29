// How a test case's output is judged. A program's output is what it printed,
// one line per `print`.

/** Ignore trailing spaces on each line, blank lines at either end and CRLF. */
const normalise = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()

/** The program's printed output against the expected output, line by line. */
export const sameOutput = (output: string, expected: string) => normalise(output) === normalise(expected)
