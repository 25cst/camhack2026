// Problems live as plain files in /problems/<slug>/ (see problems/README.md).
// They are bundled at build time, so the site stays fully static.

export type Difficulty = 'Easy' | 'Medium' | 'Hard'

export interface TestCase {
  inputs: Record<string, string>
  expected: string
}

export interface ProblemTests {
  params: string[]
  cases: TestCase[]
}

export interface Problem {
  slug: string
  id: number
  title: string
  difficulty: Difficulty
  tags: string[]
  timeLimitMs: number
  description: string
  editorial: string | null
  starter: string
  tests: ProblemTests
}

// Glob options must be inline literals for Vite to analyse them.
const descriptions = import.meta.glob<string>('/problems/*/description.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const editorials = import.meta.glob<string>('/problems/*/editorial.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const starters = import.meta.glob<string>('/problems/*/starter.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const tests = import.meta.glob<ProblemTests>('/problems/*/tests.json', {
  import: 'default',
  eager: true,
})

const DEFAULT_TIME_LIMIT_MS = 2000

function parseFrontmatter(source: string): { data: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { data: {}, body: source }
  const data: Record<string, string> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^\s*([\w-]+)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(line)
    if (kv) data[kv[1]] = kv[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return { data, body: source.slice(match[0].length) }
}

function parseDifficulty(value: string | undefined, slug: string): Difficulty {
  const v = value?.toLowerCase()
  if (v === 'easy') return 'Easy'
  if (v === 'medium' || v === 'med' || v === 'med.') return 'Medium'
  if (v === 'hard') return 'Hard'
  console.warn(`problems/${slug}: unknown difficulty ${JSON.stringify(value)}, using Medium`)
  return 'Medium'
}

function load(): Problem[] {
  const list = Object.entries(descriptions).map(([path, source], index): Problem => {
    const dir = path.slice(0, path.lastIndexOf('/'))
    const slug = dir.slice(dir.lastIndexOf('/') + 1)
    const { data, body } = parseFrontmatter(source)
    const id = Number(data.id)
    const timeLimit = Number(data.timeLimit)
    return {
      slug,
      id: Number.isFinite(id) && data.id ? id : index + 1,
      title: data.title || slug,
      difficulty: parseDifficulty(data.difficulty, slug),
      tags: (data.tags ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      timeLimitMs: Number.isFinite(timeLimit) && timeLimit > 0 ? timeLimit : DEFAULT_TIME_LIMIT_MS,
      description: body,
      editorial: editorials[`${dir}/editorial.md`] ?? null,
      starter: starters[`${dir}/starter.txt`] ?? '',
      tests: tests[`${dir}/tests.json`] ?? { params: [], cases: [] },
    }
  })
  return list.sort((a, b) => a.id - b.id || a.title.localeCompare(b.title))
}

export const problems: Problem[] = load()

export function getProblem(slug: string | undefined): Problem | undefined {
  return problems.find((p) => p.slug === slug)
}

export function neighbours(slug: string): { prev?: Problem; next?: Problem } {
  const i = problems.findIndex((p) => p.slug === slug)
  return { prev: problems[i - 1], next: problems[i + 1] }
}
