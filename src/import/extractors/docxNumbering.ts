const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export interface NumberingResolver {
  nextLabel(numId: string, ilvl: number): string | null;
}

interface LevelDef {
  start: number;
  numFmt: string;
  lvlText: string;
  lvlRestart?: number;
}

interface NumOverride {
  startOverride?: number;
  lvl?: Partial<LevelDef>;
}

interface NumDef {
  abstractNumId: string;
  overrides: Map<number, NumOverride>;
}

function getWAttr(el: Element, localName: string): string | null {
  return (
    el.getAttributeNS(W_NS, localName) ??
    el.getAttribute(`w:${localName}`) ??
    el.getAttribute(localName)
  );
}

function findDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i]!;
    if (child.nodeType === 1) {
      const el = child as Element;
      if (el.namespaceURI === W_NS && el.localName === localName) {
        return el;
      }
    }
  }
  return null;
}

function parseLevelDef(lvlEl: Element): LevelDef {
  const startEl = findDirectChild(lvlEl, 'start');
  const numFmtEl = findDirectChild(lvlEl, 'numFmt');
  const lvlTextEl = findDirectChild(lvlEl, 'lvlText');
  const lvlRestartEl = findDirectChild(lvlEl, 'lvlRestart');

  const startRaw = startEl ? getWAttr(startEl, 'val') : null;
  const start = startRaw !== null && !Number.isNaN(Number(startRaw)) ? Number(startRaw) : 1;
  const numFmt = (numFmtEl ? getWAttr(numFmtEl, 'val') : null) ?? 'decimal';
  const lvlText = (lvlTextEl ? getWAttr(lvlTextEl, 'val') : null) ?? '';

  const def: LevelDef = { start, numFmt, lvlText };
  const restartRaw = lvlRestartEl ? getWAttr(lvlRestartEl, 'val') : null;
  if (restartRaw !== null && !Number.isNaN(Number(restartRaw))) {
    def.lvlRestart = Number(restartRaw);
  }
  return def;
}

function toAlpha(num: number, upper: boolean): string {
  if (num <= 0) {
    return String(num);
  }
  let n = num;
  let result = '';
  const baseCode = upper ? 65 : 97;
  while (n > 0) {
    n -= 1;
    result = String.fromCharCode(baseCode + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

function toRoman(num: number, upper: boolean): string {
  if (num <= 0 || num >= 4000) {
    return String(num);
  }
  const table: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = num;
  let out = '';
  for (const [val, sym] of table) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return upper ? out : out.toLowerCase();
}

export function formatCounter(num: number, numFmt: string): string {
  switch (numFmt) {
    case 'decimal':
      return String(num);
    case 'upperLetter':
      return toAlpha(num, true);
    case 'lowerLetter':
      return toAlpha(num, false);
    case 'upperRoman':
      return toRoman(num, true);
    case 'lowerRoman':
      return toRoman(num, false);
    default:
      return String(num);
  }
}

/**
 * Build a stateful Word numbering resolver from `word/numbering.xml`.
 */
export function buildNumbering(numberingXml: Document | null): NumberingResolver {
  if (!numberingXml) {
    return { nextLabel: () => null };
  }

  const abstractMap = new Map<string, Map<number, LevelDef>>();
  const abstractEls = numberingXml.getElementsByTagNameNS(W_NS, 'abstractNum');
  for (let i = 0; i < abstractEls.length; i++) {
    const absEl = abstractEls[i]!;
    const absId = getWAttr(absEl, 'abstractNumId');
    if (!absId) {
      continue;
    }
    const levels = new Map<number, LevelDef>();
    const lvlEls = absEl.getElementsByTagNameNS(W_NS, 'lvl');
    for (let j = 0; j < lvlEls.length; j++) {
      const lvlEl = lvlEls[j]!;
      const ilvlRaw = getWAttr(lvlEl, 'ilvl');
      if (ilvlRaw === null) {
        continue;
      }
      levels.set(Number(ilvlRaw), parseLevelDef(lvlEl));
    }
    abstractMap.set(absId, levels);
  }

  const numMap = new Map<string, NumDef>();
  const numEls = numberingXml.getElementsByTagNameNS(W_NS, 'num');
  for (let i = 0; i < numEls.length; i++) {
    const numEl = numEls[i]!;
    const numId = getWAttr(numEl, 'numId');
    const absIdEl = findDirectChild(numEl, 'abstractNumId');
    const abstractNumId = absIdEl ? getWAttr(absIdEl, 'val') : null;
    if (!numId || !abstractNumId) {
      continue;
    }
    const overrides = new Map<number, NumOverride>();
    for (let j = 0; j < numEl.childNodes.length; j++) {
      const child = numEl.childNodes[j]!;
      if (
        child.nodeType !== 1 ||
        (child as Element).namespaceURI !== W_NS ||
        (child as Element).localName !== 'lvlOverride'
      ) {
        continue;
      }
      const ovEl = child as Element;
      const ilvlRaw = getWAttr(ovEl, 'ilvl');
      if (ilvlRaw === null) {
        continue;
      }
      const override: NumOverride = {};
      const startOvEl = findDirectChild(ovEl, 'startOverride');
      const startOvRaw = startOvEl ? getWAttr(startOvEl, 'val') : null;
      if (startOvRaw !== null && !Number.isNaN(Number(startOvRaw))) {
        override.startOverride = Number(startOvRaw);
      }
      const lvlEl = findDirectChild(ovEl, 'lvl');
      if (lvlEl) {
        override.lvl = parseLevelDef(lvlEl);
      }
      overrides.set(Number(ilvlRaw), override);
    }
    numMap.set(numId, { abstractNumId, overrides });
  }

  const counters = new Map<string, number>(); // `${abstractNumId}:${ilvl}` -> current value
  const appliedOverrides = new Set<string>(); // `${numId}:${ilvl}`

  const getEffectiveLevel = (numDef: NumDef, ilvl: number): LevelDef | null => {
    const base = abstractMap.get(numDef.abstractNumId)?.get(ilvl);
    const ov = numDef.overrides.get(ilvl)?.lvl;
    if (!base && !ov) {
      return null;
    }
    return {
      start: ov?.start ?? base?.start ?? 1,
      numFmt: ov?.numFmt ?? base?.numFmt ?? 'decimal',
      lvlText: ov?.lvlText ?? base?.lvlText ?? '',
      lvlRestart: ov?.lvlRestart ?? base?.lvlRestart,
    };
  };

  return {
    nextLabel(numId: string, ilvl: number): string | null {
      if (!numId || numId === '0') {
        return null;
      }
      const numDef = numMap.get(numId);
      if (!numDef) {
        return null;
      }
      const level = getEffectiveLevel(numDef, ilvl);
      if (!level || level.numFmt === 'bullet' || level.numFmt === 'none') {
        return null;
      }

      const counterKey = `${numDef.abstractNumId}:${ilvl}`;
      const overrideKey = `${numId}:${ilvl}`;
      const overrideVal = numDef.overrides.get(ilvl)?.startOverride;

      if (overrideVal !== undefined && !appliedOverrides.has(overrideKey)) {
        counters.set(counterKey, overrideVal);
        appliedOverrides.add(overrideKey);
      } else if (!counters.has(counterKey)) {
        counters.set(counterKey, level.start);
      } else {
        counters.set(counterKey, counters.get(counterKey)! + 1);
      }

      // Reset deeper levels of the same abstractNum
      const absLevels = abstractMap.get(numDef.abstractNumId);
      if (absLevels) {
        for (const [subIlvl] of absLevels.entries()) {
          if (subIlvl <= ilvl) {
            continue;
          }
          const subLevel = getEffectiveLevel(numDef, subIlvl);
          if (!subLevel) {
            continue;
          }
          const restartRule = subLevel.lvlRestart;
          if (restartRule === 0) {
            continue;
          }
          // In OOXML, w:lvlRestart is 1-based level index (e.g. 1 => level 0)
          const shouldRestart = restartRule === undefined || ilvl <= restartRule - 1;
          if (shouldRestart) {
            counters.delete(`${numDef.abstractNumId}:${subIlvl}`);
            appliedOverrides.delete(`${numId}:${subIlvl}`);
          }
        }
      }

      const label = level.lvlText.replace(/%([1-9])/g, (_, rawIdx: string) => {
        const refIlvl = Number(rawIdx) - 1;
        const refLevel = getEffectiveLevel(numDef, refIlvl);
        const val = counters.get(`${numDef.abstractNumId}:${refIlvl}`) ?? refLevel?.start ?? 1;
        return formatCounter(val, refLevel?.numFmt ?? 'decimal');
      });

      return label.trim() ? label : null;
    },
  };
}
