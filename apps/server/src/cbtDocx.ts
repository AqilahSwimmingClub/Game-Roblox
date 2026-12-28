/** Ubah Word (.docx) menjadi teks soal: penomoran otomatis, tabel, pecahan Equation, pangkat, garis bawah, dan gambar. */
import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';
import { superscript } from './cbtText.js';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
/** Batas isi XML setelah diekstrak: menolak arsip yang sengaja dibuat membengkak. */
const XML_MAX = 60_000_000;

const kids = (e: Element | null | undefined): Element[] => (e ? (Array.from(e.childNodes) as Node[]).filter((n): n is Element => n.nodeType === 1) : []);
const child = (e: Element | null | undefined, name: string) => kids(e).find((c) => c.localName === name);
const attr = (e: Element | undefined, name = 'val') => (e ? e.getAttributeNS(W, name) || null : null);

export interface DocxText {
  text: string;
  /** id → gambar asli (diperkecil di perangkat guru sebelum disimpan). */
  images: Map<string, { mime: string; data: Uint8Array }>;
  lostImages: number;
}

export async function readDocx(buf: Uint8Array, prefix = ''): Promise<DocxText> {
  const zip = await JSZip.loadAsync(buf);
  const xml = async (name: string): Promise<Element | null> => {
    const f = zip.file(name);
    if (!f) return null;
    const size = (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (size > XML_MAX) throw new Error('Isi dokumen terlalu besar');
    return new DOMParser({ errorHandler: { warning: () => {}, error: () => {} } }).parseFromString(await f.async('string'), 'text/xml').documentElement;
  };
  const [doc, numbering, rels] = await Promise.all([xml('word/document.xml'), xml('word/numbering.xml'), xml('word/_rels/document.xml.rels')]);
  const body = child(doc, 'body');
  if (!body) throw new Error('Bukan dokumen Word');

  // Nomor otomatis Word tidak tersimpan sebagai teks → dihitung ulang dari numbering.xml
  const levels = new Map<string, Map<string, { fmt: string | null; start: number }>>();
  const lists = new Map<string, Map<string, { fmt: string | null; start: number }> | undefined>();
  for (const a of kids(numbering).filter((e) => e.localName === 'abstractNum'))
    levels.set(attr(a, 'abstractNumId') ?? '', new Map(kids(a).filter((e) => e.localName === 'lvl').map((l) => [attr(l, 'ilvl') ?? '0', { fmt: attr(child(l, 'numFmt')), start: Number(attr(child(l, 'start')) ?? 1) }])));
  for (const n of kids(numbering).filter((e) => e.localName === 'num')) lists.set(attr(n, 'numId') ?? '', levels.get(attr(child(n, 'abstractNumId')) ?? ''));
  const counters = new Map<string, number>();
  const autoNumber = (p: Element): string => {
    const np = child(child(p, 'pPr'), 'numPr');
    if (!np) return '';
    const id = attr(child(np, 'numId')) ?? '';
    const lvl = attr(child(np, 'ilvl')) ?? '0';
    const def = lists.get(id)?.get(lvl);
    if (!def) return '';
    for (const k of [...counters.keys()]) {
      const [a, b] = k.split('|');
      if (a === id && Number(b) > Number(lvl)) counters.delete(k);
    }
    const k = `${id}|${lvl}`;
    const n = counters.has(k) ? counters.get(k)! + 1 : def.start;
    counters.set(k, n);
    if (def.fmt === 'decimal') return `${n}. `;
    return /Letter$/.test(def.fmt ?? '') ? `${String.fromCharCode(65 + ((n - 1) % 26))}. ` : '';
  };

  const target = new Map(kids(rels).map((r) => [r.getAttribute('Id') ?? '', r.getAttribute('Target') ?? '']));
  const wanted = new Map<string, { file: JSZip.JSZipObject; mime: string }>();
  let lostImages = 0;
  const picture = (rid: string | null): string => {
    const t = target.get(rid ?? '') ?? '';
    const file = zip.file(t.startsWith('/') ? t.slice(1) : `word/${t}`);
    const mime = MIME[t.split('.').pop()?.toLowerCase() ?? ''];
    if (!file || !mime) {
      lostImages++;
      return '';
    }
    wanted.set(prefix + rid, { file, mime });
    return `[[gambar:${prefix}${rid}]]`;
  };

  const content = (e: Element, style: { sup?: boolean; under?: boolean } = {}): string => {
    let s = '';
    for (const c of kids(e)) {
      const math = c.namespaceURI?.endsWith('/math');
      switch (c.localName) {
        case 't': {
          let t = c.textContent ?? '';
          if (style.sup && /^[\d-]+$/.test(t)) t = superscript(t);
          s += style.under && t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1__$2__$3') : t;
          break;
        }
        case 'tab':
          s += '\t';
          break;
        case 'br':
        case 'cr':
          s += '\n';
          break;
        case 'r': {
          const p = child(c, 'rPr');
          const u = attr(child(p, 'u'));
          s += content(c, { sup: attr(child(p, 'vertAlign')) === 'superscript', under: !!u && u !== 'none' });
          break;
        }
        case 'f':
          s += math ? `{${content(child(c, 'num')!).trim()}/${content(child(c, 'den')!).trim()}}` : content(c, style);
          break;
        case 'sSup':
          s += math ? content(child(c, 'e')!) + superscript(content(child(c, 'sup')!)) : content(c, style);
          break;
        case 'blip':
          s += picture(c.getAttributeNS(R, 'embed'));
          break;
        case 'imagedata':
          s += picture(c.getAttributeNS(R, 'id'));
          break;
        case 'Fallback':
        case 'del':
        case 'pPr':
        case 'rPr':
        case 'txbxContent':
          break;
        default:
          s += content(c, style);
      }
    }
    return s.replace(/__(\s*)__/g, '$1');
  };

  const lines: string[] = [];
  const walk = (e: Element) => {
    for (const c of kids(e)) {
      if (c.localName === 'p') lines.push(autoNumber(c) + content(c));
      else if (c.localName === 'tbl') {
        for (const r of kids(c).filter((x) => x.localName === 'tr')) {
          const cells = kids(r).filter((x) => x.localName === 'tc');
          lines.push(`| ${cells.map((x) => kids(x).filter((y) => y.localName === 'p').map((p) => content(p)).join(' ').replace(/\s+/g, ' ').trim()).join(' | ')} |`);
        }
      } else if (c.localName === 'sdt' || c.localName === 'sdtContent') walk(c);
    }
  };
  walk(body);
  const images: DocxText['images'] = new Map();
  for (const [id, w] of wanted) images.set(id, { mime: w.mime, data: await w.file.async('uint8array') });
  return { text: lines.join('\n'), images, lostImages };
}
