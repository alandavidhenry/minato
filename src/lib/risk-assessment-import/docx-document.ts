// Reads the body of a Word document (word/document.xml) into paragraphs and
// tables. Only the parts the risk-assessment import needs are kept: text,
// grid positions, horizontal spans and vertical merges. Pure: the caller
// unzips the .docx.
import type { DocxBlock, DocxCell } from '@/types/risk-assessment-import'

interface XmlNode {
  name: string
  attrs: Record<string, string>
  children: XmlChild[]
}

type XmlChild = XmlNode | string

const TOKEN =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g
const ATTR = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => {
    const entity = String(e).toLowerCase()
    if (entity.startsWith('#x')) {
      return String.fromCodePoint(parseInt(entity.slice(2), 16))
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(parseInt(entity.slice(1), 10))
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity] ?? ''
  })
}

function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: '#root', attrs: {}, children: [] }
  const stack: XmlNode[] = [root]
  for (const match of xml.matchAll(TOKEN)) {
    const [, cdata, closing, name, rawAttrs, selfClosing, text] = match
    const parent = stack[stack.length - 1]
    if (text !== undefined) {
      parent.children.push(decodeEntities(text))
    } else if (cdata !== undefined) {
      parent.children.push(cdata)
    } else if (name === undefined) {
      continue // comment or processing instruction
    } else if (closing) {
      if (stack.length > 1) stack.pop()
    } else {
      const attrs: Record<string, string> = {}
      for (const [, key, dq, sq] of (rawAttrs ?? '').matchAll(ATTR)) {
        attrs[key] = decodeEntities(dq ?? sq ?? '')
      }
      const node: XmlNode = { name, attrs, children: [] }
      parent.children.push(node)
      if (!selfClosing) stack.push(node)
    }
  }
  return root
}

function elements(node: XmlNode): XmlNode[] {
  return node.children.filter((c): c is XmlNode => typeof c !== 'string')
}

function child(node: XmlNode, name: string): XmlNode | undefined {
  return elements(node).find((c) => c.name === name)
}

function find(node: XmlNode, name: string): XmlNode | undefined {
  for (const c of elements(node)) {
    if (c.name === name) return c
    const found = find(c, name)
    if (found) return found
  }
  return undefined
}

// Elements named `name` below `node`, looking through wrappers such as
// content controls but not into nested tables.
function descendants(node: XmlNode, name: string): XmlNode[] {
  const found: XmlNode[] = []
  for (const c of elements(node)) {
    if (c.name === name) found.push(c)
    else if (c.name !== 'w:tbl') found.push(...descendants(c, name))
  }
  return found
}

// Text of one paragraph: runs, tabs as spaces, breaks as new lines.
// Deleted tracked changes (w:delText) are skipped.
function runText(node: XmlNode): string {
  let out = ''
  for (const c of elements(node)) {
    if (c.name === 'w:t') {
      out += c.children.filter((x) => typeof x === 'string').join('')
    } else if (c.name === 'w:tab') {
      out += ' '
    } else if (c.name === 'w:br' || c.name === 'w:cr') {
      out += '\n'
    } else if (c.name !== 'w:del' && c.name !== 'w:pPr' && c.name !== 'w:rPr') {
      out += runText(c)
    }
  }
  return out
}

function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('\n')
}

// All paragraph text inside a node, nested tables included, in order.
function allParagraphText(node: XmlNode): string[] {
  const lines: string[] = []
  for (const c of elements(node)) {
    if (c.name === 'w:p') lines.push(runText(c))
    else lines.push(...allParagraphText(c))
  }
  return lines
}

function intAttr(node: XmlNode | undefined, fallback: number): number {
  const value = Number.parseInt(node?.attrs['w:val'] ?? '', 10)
  return Number.isNaN(value) ? fallback : value
}

function readCell(tc: XmlNode, gridStart: number): DocxCell {
  const props = child(tc, 'w:tcPr')
  const vMergeNode = props && child(props, 'w:vMerge')
  let vMerge: DocxCell['vMerge'] = null
  if (vMergeNode) {
    vMerge = vMergeNode.attrs['w:val'] === 'restart' ? 'restart' : 'continue'
  }
  return {
    text: tidy(allParagraphText(tc).join('\n')),
    gridStart,
    gridSpan: Math.max(1, intAttr(props && child(props, 'w:gridSpan'), 1)),
    vMerge
  }
}

function readTable(tbl: XmlNode): DocxCell[][] {
  return descendants(tbl, 'w:tr').map((tr) => {
    const rowProps = child(tr, 'w:trPr')
    let column = intAttr(rowProps && child(rowProps, 'w:gridBefore'), 0)
    return descendants(tr, 'w:tc').map((tc) => {
      const cell = readCell(tc, column)
      column += cell.gridSpan
      return cell
    })
  })
}

function readBlocks(node: XmlNode): DocxBlock[] {
  const blocks: DocxBlock[] = []
  for (const c of elements(node)) {
    if (c.name === 'w:p') {
      const text = tidy(runText(c))
      if (text) blocks.push({ kind: 'paragraph', text })
    } else if (c.name === 'w:tbl') {
      blocks.push({ kind: 'table', rows: readTable(c) })
    } else if (c.name !== 'w:sectPr') {
      blocks.push(...readBlocks(c))
    }
  }
  return blocks
}

export function parseDocumentXml(xml: string): DocxBlock[] {
  const body = find(parseXml(xml), 'w:body')
  if (!body) throw new Error('No w:body in document.xml')
  return readBlocks(body)
}
