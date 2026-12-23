import { describe, expect, it } from 'vitest'

import { parseDocumentXml } from '../docx-document'

function doc(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`
}

function p(...runs: string[]): string {
  return `<w:p><w:pPr><w:jc w:val="left"/></w:pPr>${runs
    .map((r) => `<w:r><w:t xml:space="preserve">${r}</w:t></w:r>`)
    .join('')}</w:p>`
}

function tc(content: string, props = ''): string {
  return `<w:tc><w:tcPr>${props}</w:tcPr>${content}</w:tc>`
}

describe('parseDocumentXml', () => {
  it('returns paragraphs with their run text joined', () => {
    expect(parseDocumentXml(doc(p('Hello ', 'world')))).toEqual([
      { kind: 'paragraph', text: 'Hello world' }
    ])
  })

  it('skips empty paragraphs', () => {
    expect(parseDocumentXml(doc('<w:p/>' + p('  ')))).toEqual([])
  })

  it('decodes XML entities', () => {
    const blocks = parseDocumentXml(
      doc(
        p(
          'Slips &amp; trips &lt;3&gt; &quot;x&quot; &apos;y&apos; &#8211; &#x2014;'
        )
      )
    )
    expect(blocks[0]).toEqual({
      kind: 'paragraph',
      text: 'Slips & trips <3> "x" \'y\' – —'
    })
  })

  it('turns tabs into spaces and breaks into new lines', () => {
    const xml = doc(
      '<w:p><w:r><w:t>A</w:t><w:tab/><w:t>B</w:t><w:br/><w:t>C</w:t></w:r></w:p>'
    )
    expect(parseDocumentXml(xml)[0]).toEqual({
      kind: 'paragraph',
      text: 'A B\nC'
    })
  })

  it('ignores deleted tracked-change text and keeps inserted text', () => {
    const xml = doc(
      '<w:p><w:r><w:t>Keep </w:t></w:r><w:del><w:r><w:delText>gone</w:delText></w:r></w:del><w:ins><w:r><w:t>new</w:t></w:r></w:ins></w:p>'
    )
    expect(parseDocumentXml(xml)[0]).toEqual({
      kind: 'paragraph',
      text: 'Keep new'
    })
  })

  it('reads table cells with grid positions, spans and vertical merges', () => {
    const xml = doc(
      `<w:tbl><w:tblPr/><w:tblGrid/>
        <w:tr>${tc(p('Hazard'), '<w:vMerge w:val="restart"/>')}${tc(
          p('Who'),
          '<w:gridSpan w:val="2"/>'
        )}${tc(p('Rating'))}</w:tr>
        <w:tr>${tc('<w:p/>', '<w:vMerge/>')}${tc(
          p('Persons'),
          '<w:gridSpan w:val="2"/>'
        )}${tc(p('Use matrix'))}</w:tr>
      </w:tbl>`
    )
    expect(parseDocumentXml(xml)).toEqual([
      {
        kind: 'table',
        rows: [
          [
            { text: 'Hazard', gridStart: 0, gridSpan: 1, vMerge: 'restart' },
            { text: 'Who', gridStart: 1, gridSpan: 2, vMerge: null },
            { text: 'Rating', gridStart: 3, gridSpan: 1, vMerge: null }
          ],
          [
            { text: '', gridStart: 0, gridSpan: 1, vMerge: 'continue' },
            { text: 'Persons', gridStart: 1, gridSpan: 2, vMerge: null },
            { text: 'Use matrix', gridStart: 3, gridSpan: 1, vMerge: null }
          ]
        ]
      }
    ])
  })

  it('joins the paragraphs of a cell with new lines', () => {
    const xml = doc(
      `<w:tbl><w:tr>${tc(p('Line one') + p('Line two'))}</w:tr></w:tbl>`
    )
    const table = parseDocumentXml(xml)[0]
    expect(table.kind === 'table' && table.rows[0][0].text).toBe(
      'Line one\nLine two'
    )
  })

  it('offsets cells by gridBefore', () => {
    const xml = doc(
      `<w:tbl><w:tr><w:trPr><w:gridBefore w:val="2"/></w:trPr>${tc(
        p('X')
      )}</w:tr></w:tbl>`
    )
    const table = parseDocumentXml(xml)[0]
    expect(table.kind === 'table' && table.rows[0][0].gridStart).toBe(2)
  })

  it('looks through content controls around rows and cells', () => {
    const xml = doc(
      `<w:tbl><w:sdt><w:sdtContent><w:tr><w:sdt><w:sdtContent>${tc(
        p('Wrapped')
      )}</w:sdtContent></w:sdt></w:tr></w:sdtContent></w:sdt></w:tbl>`
    )
    const table = parseDocumentXml(xml)[0]
    expect(table.kind === 'table' && table.rows[0][0].text).toBe('Wrapped')
  })

  it('keeps nested table text inside the outer cell, not as rows', () => {
    const inner = `<w:tbl><w:tr>${tc(p('Inner A'))}${tc(p('Inner B'))}</w:tr></w:tbl>`
    const xml = doc(`<w:tbl><w:tr>${tc(p('Outer') + inner)}</w:tr></w:tbl>`)
    const blocks = parseDocumentXml(xml)
    expect(blocks).toHaveLength(1)
    const table = blocks[0]
    expect(table.kind === 'table' && table.rows).toHaveLength(1)
    expect(table.kind === 'table' && table.rows[0][0].text).toBe(
      'Outer\nInner A\nInner B'
    )
  })

  it('keeps document order of paragraphs and tables', () => {
    const xml = doc(
      p('Before') + `<w:tbl><w:tr>${tc(p('Cell'))}</w:tr></w:tbl>` + p('After')
    )
    expect(parseDocumentXml(xml).map((b) => b.kind)).toEqual([
      'paragraph',
      'table',
      'paragraph'
    ])
  })

  it('throws when there is no document body', () => {
    expect(() => parseDocumentXml('<w:document/>')).toThrow()
  })
})
