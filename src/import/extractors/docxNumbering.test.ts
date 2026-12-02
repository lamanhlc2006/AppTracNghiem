// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildNumbering } from './docxNumbering';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function parseXml(xml: string): Document {
  return new DOMParser().parseFromString(xml, 'application/xml');
}

describe('docxNumbering', () => {
  it('returns null when numberingXml is null or numFmt is bullet', () => {
    const empty = buildNumbering(null);
    expect(empty.nextLabel('1', 0)).toBeNull();

    const doc = parseXml(`
      <w:numbering xmlns:w="${W_NS}">
        <w:abstractNum w:abstractNumId="10">
          <w:lvl w:ilvl="0">
            <w:numFmt w:val="bullet"/>
            <w:lvlText w:val="•"/>
          </w:lvl>
        </w:abstractNum>
        <w:num w:numId="1"><w:abstractNumId w:val="10"/></w:num>
      </w:numbering>`);
    const resolver = buildNumbering(doc);
    expect(resolver.nextLabel('1', 0)).toBeNull();
    expect(resolver.nextLabel('0', 0)).toBeNull();
  });

  it('formats decimal, upperLetter, lowerLetter, upperRoman and lowerRoman counters', () => {
    const doc = parseXml(`
      <w:numbering xmlns:w="${W_NS}">
        <w:abstractNum w:abstractNumId="1">
          <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="Câu %1:"/></w:lvl>
          <w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%2."/></w:lvl>
          <w:lvl w:ilvl="2"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%3)"/></w:lvl>
          <w:lvl w:ilvl="3"><w:start w:val="1"/><w:numFmt w:val="upperRoman"/><w:lvlText w:val="%4."/></w:lvl>
          <w:lvl w:ilvl="4"><w:start w:val="1"/><w:numFmt w:val="lowerRoman"/><w:lvlText w:val="%5."/></w:lvl>
        </w:abstractNum>
        <w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
      </w:numbering>`);
    const resolver = buildNumbering(doc);

    expect(resolver.nextLabel('1', 0)).toBe('Câu 1:');
    expect(resolver.nextLabel('1', 1)).toBe('A.');
    expect(resolver.nextLabel('1', 1)).toBe('B.');
    expect(resolver.nextLabel('1', 2)).toBe('a)');
    expect(resolver.nextLabel('1', 2)).toBe('b)');
    expect(resolver.nextLabel('1', 3)).toBe('I.');
    expect(resolver.nextLabel('1', 4)).toBe('i.');
  });

  it('restarts child level counters when parent level advances (respecting lvlRestart)', () => {
    const doc = parseXml(`
      <w:numbering xmlns:w="${W_NS}">
        <w:abstractNum w:abstractNumId="2">
          <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="Câu %1:"/></w:lvl>
          <w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%2."/></w:lvl>
          <w:lvl w:ilvl="2"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%3)"/><w:lvlRestart w:val="0"/></w:lvl>
        </w:abstractNum>
        <w:num w:numId="5"><w:abstractNumId w:val="2"/></w:num>
      </w:numbering>`);
    const resolver = buildNumbering(doc);

    expect(resolver.nextLabel('5', 0)).toBe('Câu 1:');
    expect(resolver.nextLabel('5', 1)).toBe('A.');
    expect(resolver.nextLabel('5', 1)).toBe('B.');
    expect(resolver.nextLabel('5', 2)).toBe('1)');

    // Advancing parent level 0 restarts level 1 to A, while level 2 (lvlRestart=0) continues
    expect(resolver.nextLabel('5', 0)).toBe('Câu 2:');
    expect(resolver.nextLabel('5', 1)).toBe('A.');
    expect(resolver.nextLabel('5', 2)).toBe('2)');
  });

  it('supports startOverride across multiple numIds sharing an abstractNum', () => {
    const doc = parseXml(`
      <w:numbering xmlns:w="${W_NS}">
        <w:abstractNum w:abstractNumId="3">
          <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%1."/></w:lvl>
        </w:abstractNum>
        <w:num w:numId="10">
          <w:abstractNumId w:val="3"/>
          <w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride>
        </w:num>
        <w:num w:numId="11">
          <w:abstractNumId w:val="3"/>
          <w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride>
        </w:num>
        <w:num w:numId="12">
          <w:abstractNumId w:val="3"/>
          <w:lvlOverride w:ilvl="0"><w:startOverride w:val="3"/></w:lvlOverride>
        </w:num>
      </w:numbering>`);
    const resolver = buildNumbering(doc);

    expect(resolver.nextLabel('10', 0)).toBe('A.');
    expect(resolver.nextLabel('10', 0)).toBe('B.');
    expect(resolver.nextLabel('11', 0)).toBe('A.');
    expect(resolver.nextLabel('12', 0)).toBe('C.');
    expect(resolver.nextLabel('12', 0)).toBe('D.');
  });
});
