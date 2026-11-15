import React from 'react';

// Small, safe Markdown renderer for AI answers. It builds React elements (no
// raw HTML), so model output can never inject markup. Supports headings,
// bullet and numbered lists, tables, rules, **bold**, *italic* and `code`.

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key} className="font-bold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={key} className="px-1 py-0.5 rounded bg-gray-200/70 dark:bg-slate-700 text-[0.85em]">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
}

const isTableLine = (l: string): boolean => l.trim().startsWith('|') && l.trim().endsWith('|');
const isSeparatorRow = (l: string): boolean => /^\|?[\s:|-]+\|?$/.test(l.trim()) && l.includes('-');

export function Markdown({ text }: { text: string }): React.ReactElement {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) { i += 1; continue; }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`b${k++}`} className="my-3 border-gray-200 dark:border-slate-700" />);
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length;
      const cls = level <= 2
        ? 'text-base font-bold mt-4 mb-1 text-gray-900 dark:text-white'
        : 'text-sm font-bold mt-3 mb-1 text-gray-900 dark:text-white';
      blocks.push(<p key={`b${k}`} className={cls}>{renderInline(heading[2], `h${k}`)}</p>);
      k += 1;
      i += 1;
      continue;
    }

    if (isTableLine(line)) {
      const rows: string[] = [];
      while (i < lines.length && isTableLine(lines[i])) { rows.push(lines[i]); i += 1; }
      const header = splitRow(rows[0]);
      const body = rows.slice(1).filter(r => !isSeparatorRow(r)).map(splitRow);
      blocks.push(
        <div key={`b${k}`} className="overflow-x-auto my-2">
          <table className="min-w-full text-xs border-collapse">
            <thead>
              <tr>{header.map((c, ci) => (
                <th key={ci} className="text-left font-bold px-2 py-1.5 border-b border-gray-300 dark:border-slate-600">{renderInline(c, `th${k}-${ci}`)}</th>
              ))}</tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>{r.map((c, ci) => (
                  <td key={ci} className="px-2 py-1.5 border-b border-gray-100 dark:border-slate-700 align-top">{renderInline(c, `td${k}-${ri}-${ci}`)}</td>
                ))}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      k += 1;
      continue;
    }

    const bullet = /^(\s*)[*-]\s+(.*)$/.exec(line);
    const numbered = /^(\s*)\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      const items: { indent: number; text: string }[] = [];
      while (i < lines.length) {
        const b = /^(\s*)[*-]\s+(.*)$/.exec(lines[i]);
        const n = /^(\s*)\d+[.)]\s+(.*)$/.exec(lines[i]);
        const m = ordered ? n : b;
        if (!m) break;
        items.push({ indent: m[1].length, text: m[2] });
        i += 1;
      }
      const ListTag = ordered ? 'ol' : 'ul';
      blocks.push(
        <ListTag key={`b${k}`} className={`${ordered ? 'list-decimal' : 'list-disc'} pl-5 my-1 space-y-1`}>
          {items.map((it, ii) => (
            <li key={ii} style={it.indent >= 2 ? { marginLeft: `${Math.min(it.indent, 8) * 0.5}rem` } : undefined}>
              {renderInline(it.text, `li${k}-${ii}`)}
            </li>
          ))}
        </ListTag>,
      );
      k += 1;
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6})\s+/.test(lines[i].trim()) &&
      !isTableLine(lines[i]) &&
      !/^(\s*)([*-]|\d+[.)])\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    blocks.push(<p key={`b${k}`} className="my-1">{renderInline(para.join(' '), `p${k}`)}</p>);
    k += 1;
  }

  return <div className="text-sm leading-relaxed text-gray-800 dark:text-slate-200">{blocks}</div>;
}

export default Markdown;
