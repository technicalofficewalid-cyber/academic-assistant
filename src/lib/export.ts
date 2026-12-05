import type { Author, DocType, MergedReference } from '../connectors/types';
import { initials } from './text';

/**
 * Reference export. Five styles, one plain-text bibliography per style, with the
 * author formatting each style actually requires. No library is needed and no
 * citation is invented: only fields the record carries are printed.
 */

export type ExportFormat = 'bibtex' | 'ris' | 'apa7' | 'mla9' | 'chicago';

export const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string; extension: string; mime: string }> = [
  { id: 'bibtex', label: 'BibTeX', extension: 'bib', mime: 'application/x-bibtex' },
  { id: 'ris', label: 'RIS', extension: 'ris', mime: 'application/x-research-info-systems' },
  { id: 'apa7', label: 'APA 7', extension: 'txt', mime: 'text/plain' },
  { id: 'mla9', label: 'MLA 9', extension: 'txt', mime: 'text/plain' },
  { id: 'chicago', label: 'Chicago', extension: 'txt', mime: 'text/plain' },
];

function family(author: Author): string {
  return author.family ?? author.name;
}

function given(author: Author): string {
  return author.given ?? '';
}

/** "Family, G. G." — APA, Chicago bibliography. */
function invertedAuthor(author: Author): string {
  const fam = family(author);
  const init = initials(given(author));
  return init ? `${fam}, ${init}` : fam;
}

/** "Given Family" — MLA's second author, Chicago's second author. */
function naturalAuthor(author: Author): string {
  const fam = family(author);
  const giv = given(author);
  return giv ? `${giv} ${fam}` : fam;
}

function apaAuthors(authors: Author[]): string {
  if (authors.length === 0) return '';
  const list = authors.length > 20 ? [...authors.slice(0, 19), ...authors.slice(-1)] : authors;
  const names = list.map(invertedAuthor);
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]}, & ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`;
}

function mlaAuthors(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return invertedAuthor(authors[0]);
  if (authors.length === 2) return `${invertedAuthor(authors[0])}, and ${naturalAuthor(authors[1])}`;
  return `${invertedAuthor(authors[0])}, et al`;
}

function chicagoAuthors(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return invertedAuthor(authors[0]);
  if (authors.length <= 3) {
    const rest = authors.slice(1).map(naturalAuthor);
    return `${invertedAuthor(authors[0])}, and ${rest.join(', and ')}`;
  }
  return `${invertedAuthor(authors[0])}, et al`;
}

function ensurePeriod(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function venueText(reference: MergedReference): string | null {
  return reference.venue ?? reference.publisher ?? null;
}

function volumeIssue(reference: MergedReference, style: 'apa' | 'mla' | 'chicago'): string | null {
  const { volume, issue, pages } = reference.signals;
  if (style === 'apa') {
    const head = volume ? (issue ? `${volume}(${issue})` : volume) : '';
    const joined = [head, pages].filter(Boolean).join(', ');
    return joined || null;
  }
  const parts: string[] = [];
  if (volume) parts.push(style === 'mla' ? `vol. ${volume}` : volume);
  if (issue) parts.push(style === 'mla' ? `no. ${issue}` : `(${issue})`);
  if (pages) parts.push(style === 'mla' ? `pp. ${pages}` : pages);
  return parts.length ? parts.join(', ') : null;
}

function doiLink(reference: MergedReference): string | null {
  if (reference.doi) return `https://doi.org/${reference.doi}`;
  return reference.url ?? null;
}

function typeLabel(reference: MergedReference): string | null {
  switch (reference.docType) {
    case 'thesis':
      return 'Doctoral dissertation';
    case 'preprint':
      return 'Preprint';
    case 'conference':
      return 'Conference paper';
    case 'book':
      return 'Book';
    case 'book-chapter':
      return 'Book chapter';
    case 'report':
      return 'Report';
    case 'review':
      return 'Review';
    default:
      return null;
  }
}

export function formatAPA7(reference: MergedReference): string {
  const authors = apaAuthors(reference.authors);
  const year = reference.year ? `(${reference.year}).` : '(n.d.).';
  const title = ensurePeriod(reference.title);
  const venue = venueText(reference);
  const vi = volumeIssue(reference, 'apa');
  const link = doiLink(reference);
  const head = [authors ? `${authors} ` : '', `${year} `, title].join('');

  if (!venue) {
    const label = typeLabel(reference);
    return [head, label ? ` [${label}].` : '', link ? ` ${link}` : ''].join('').replace(/\s+/g, ' ').trim();
  }

  const tail = `${venue}${vi ? `, ${vi}` : ''}.${link ? ` ${link}` : ''}`;
  return `${head} ${tail}`.replace(/\s+/g, ' ').trim();
}

export function formatMLA9(reference: MergedReference): string {
  const authors = mlaAuthors(reference.authors);
  const standalone = reference.docType === 'book' || reference.docType === 'thesis';
  const title = standalone ? ensurePeriod(reference.title) : `"${ensurePeriod(reference.title)}"`;
  const venue = venueText(reference);
  const vi = volumeIssue(reference, 'mla');
  const link = doiLink(reference);
  const head = authors ? `${ensurePeriod(authors)} ${title}` : title;

  if (!venue) {
    return [head, reference.year ? `${reference.year}.` : '', link ? `${link}.` : ''].filter(Boolean).join(' ').trim();
  }

  const container = [venue, vi, reference.year ? String(reference.year) : ''].filter(Boolean).join(', ');
  return [head, `${container}.`, link ? `${link}.` : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export function formatChicago(reference: MergedReference): string {
  const authors = chicagoAuthors(reference.authors);
  const year = reference.year ? `${reference.year}.` : 'n.d.';
  const standalone = reference.docType === 'book' || reference.docType === 'thesis';
  const title = standalone ? ensurePeriod(reference.title) : `"${ensurePeriod(reference.title)}"`;
  const venue = venueText(reference);
  const vi = volumeIssue(reference, 'chicago');
  const link = doiLink(reference);
  const head = [authors ? ensurePeriod(authors) : '', year, title].filter(Boolean).join(' ');

  if (!venue) return [head, link ? `${link}.` : ''].filter(Boolean).join(' ').trim();

  const container = vi ? `${venue} ${vi}.` : `${venue}.`;
  return [head, container, link ? `${link}.` : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function bibtexType(docType: DocType): string {
  switch (docType) {
    case 'article':
    case 'review':
      return 'article';
    case 'conference':
      return 'inproceedings';
    case 'thesis':
      return 'phdthesis';
    case 'book':
      return 'book';
    case 'book-chapter':
      return 'incollection';
    case 'report':
      return 'techreport';
    default:
      return 'misc';
  }
}

function bibtexKey(reference: MergedReference): string {
  const first = reference.authors[0] ? family(reference.authors[0]) : 'ref';
  const word = reference.title.split(/\s+/).find((token) => token.length > 3) ?? 'work';
  const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${clean(first) || 'ref'}${reference.year ?? ''}${clean(word).slice(0, 12)}`;
}

function bibtexEscape(value: string): string {
  return value.replace(/([&%$#_])/g, '\\$1').replace(/\s+/g, ' ').trim();
}

export function formatBibTeX(reference: MergedReference): string {
  const type = bibtexType(reference.docType);
  const venueField = type === 'article' ? 'journal' : type === 'inproceedings' || type === 'incollection' ? 'booktitle' : 'howpublished';
  const fields: Array<[string, string | null]> = [
    [
      'author',
      reference.authors.length
        ? reference.authors
            .map((author) => (given(author) ? `${family(author)}, ${given(author)}` : family(author)))
            .join(' and ')
        : null,
    ],
    ['title', `{${bibtexEscape(reference.title)}}`],
    [venueField, reference.venue ? bibtexEscape(reference.venue) : null],
    ['year', reference.year ? String(reference.year) : null],
    ['volume', reference.signals.volume ?? null],
    ['number', reference.signals.issue ?? null],
    ['pages', reference.signals.pages ?? null],
    ['publisher', reference.publisher ? bibtexEscape(reference.publisher) : null],
    ['doi', reference.doi],
    ['url', reference.url],
    ['language', reference.language],
  ];

  const body = fields
    .filter(([, value]) => Boolean(value))
    .map(([name, value]) => `  ${name} = {${value}}`)
    .join(',\n');

  return `@${type}{${bibtexKey(reference)},\n${body}\n}`;
}

function risType(docType: DocType): string {
  switch (docType) {
    case 'article':
    case 'review':
      return 'JOUR';
    case 'conference':
      return 'CPAPER';
    case 'thesis':
      return 'THES';
    case 'book':
      return 'BOOK';
    case 'book-chapter':
      return 'CHAP';
    case 'report':
      return 'RPRT';
    default:
      return 'GEN';
  }
}

export function formatRIS(reference: MergedReference): string {
  const lines: string[] = [`TY  - ${risType(reference.docType)}`];
  for (const author of reference.authors) {
    lines.push(`AU  - ${given(author) ? `${family(author)}, ${given(author)}` : family(author)}`);
  }
  lines.push(`TI  - ${reference.title}`);
  if (reference.venue) lines.push(`T2  - ${reference.venue}`);
  if (reference.publisher) lines.push(`PB  - ${reference.publisher}`);
  if (reference.year) lines.push(`PY  - ${reference.year}`);
  if (reference.signals.volume) lines.push(`VL  - ${reference.signals.volume}`);
  if (reference.signals.issue) lines.push(`IS  - ${reference.signals.issue}`);
  if (reference.signals.pages) {
    const [start, end] = reference.signals.pages.split(/[-–]/);
    if (start) lines.push(`SP  - ${start.trim()}`);
    if (end) lines.push(`EP  - ${end.trim()}`);
  }
  if (reference.doi) lines.push(`DO  - ${reference.doi}`);
  if (reference.url) lines.push(`UR  - ${reference.url}`);
  if (reference.abstract) lines.push(`AB  - ${reference.abstract}`);
  if (reference.language) lines.push(`LA  - ${reference.language}`);
  lines.push('ER  - ', '');
  return lines.join('\n');
}

export function buildBibliography(references: MergedReference[], format: ExportFormat): string {
  switch (format) {
    case 'bibtex':
      return references.map(formatBibTeX).join('\n\n');
    case 'ris':
      return references.map(formatRIS).join('\n');
    case 'apa7':
      return references.map(formatAPA7).join('\n\n');
    case 'mla9':
      return references.map(formatMLA9).join('\n\n');
    case 'chicago':
      return references.map(formatChicago).join('\n\n');
    default:
      return '';
  }
}

export function downloadBibliography(references: MergedReference[], format: ExportFormat): void {
  const meta = EXPORT_FORMATS.find((entry) => entry.id === format);
  const content = buildBibliography(references, format);
  const blob = new Blob([content], { type: `${meta?.mime ?? 'text/plain'};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `academic-assistant-${format}-${new Date().toISOString().slice(0, 10)}.${meta?.extension ?? 'txt'}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
