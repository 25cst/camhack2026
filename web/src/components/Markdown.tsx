import type { ComponentProps } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import { Link } from 'react-router-dom'
import remarkGfm from 'remark-gfm'
import { MermaidDiagram } from './MermaidDiagram'

/** The bits of an HTML syntax tree (hast) node that headingIds uses. */
interface TreeNode {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: TreeNode[]
}

const textOf = (node: TreeNode): string =>
  node.type === 'text' ? (node.value ?? '') : (node.children ?? []).map(textOf).join('')

/** `What's a node?` → `whats-a-node` */
const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-') || 'section'

const isHeading = (node: TreeNode) => node.type === 'element' && /^h[1-6]$/.test(node.tagName ?? '')

/** Rehype plugin: give every heading a unique id from its text (`intro`, `intro-2`, ...). */
function headingIds() {
  return (tree: TreeNode) => {
    const used = new Map<string, number>()
    const visit = (node: TreeNode) => {
      if (isHeading(node)) {
        const base = slugify(textOf(node))
        const n = (used.get(base) ?? 0) + 1
        used.set(base, n)
        node.properties = { ...node.properties, id: n === 1 ? base : `${base}-${n}` }
      }
      node.children?.forEach(visit)
    }
    visit(tree)
  }
}

/** A heading that links to itself; its id comes from headingIds. */
function LinkedHeading({ tag: Tag, id, children, ...props }: ComponentProps<'h1'> & { tag: HeadingTag }) {
  return (
    <Tag id={id} {...props}>
      <a href={`#${id}`} className="heading-link">
        {children}
      </a>
    </Tag>
  )
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
const headingTags: HeadingTag[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']

/** The source of a ```mermaid block, or null if `node` (a <pre>) is any other code block. */
function mermaidSource(node: TreeNode | undefined): string | null {
  const code = node?.children?.find((child) => child.type === 'element')
  const classes = code?.tagName === 'code' ? code.properties?.className : undefined
  return Array.isArray(classes) && classes.includes('language-mermaid') ? textOf(code!) : null
}

/** Site links stay in the app, `#` links stay on the page, anything else opens a new tab. */
function MarkdownLink({ href = '', children, ...props }: ComponentProps<'a'>) {
  if (href.startsWith('/')) return <Link to={href}>{children}</Link>
  if (href.startsWith('#')) return <a href={href} {...props}>{children}</a>
  return (
    <a href={href} {...props} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

interface Props {
  children: string
  /** Give headings ids and make them links to themselves, for long articles. */
  linkHeadings?: boolean
}

// Built once: a fresh override function each render is a new component type to
// React, which remounts everything under it (mermaid diagrams flash "Loading").
const baseComponents: Components = {
  a: ({ node: _node, ...props }) => <MarkdownLink {...props} />,
  pre: ({ node, ...props }) => {
    const source = mermaidSource(node as TreeNode | undefined)
    return source === null ? <pre {...props} /> : <MermaidDiagram source={source.trimEnd()} />
  },
}

const headingComponents: Components = { ...baseComponents }
for (const tag of headingTags) {
  headingComponents[tag] = ({ node: _node, ...props }) => <LinkedHeading tag={tag} {...props} />
}

export function Markdown({ children, linkHeadings = false }: Props) {
  const components = linkHeadings ? headingComponents : baseComponents

  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={linkHeadings ? [headingIds] : []}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
