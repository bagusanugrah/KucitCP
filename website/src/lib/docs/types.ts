export type DocListItem = string | { text: string; subitems?: string[] };

export type DocBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; id: string; text: string }
  | { type: 'h3'; id: string; text: string }
  | { type: 'code'; code: string; language?: string; title?: string; output?: boolean }
  | { type: 'list'; items: DocListItem[] }
  | { type: 'ordered'; items: DocListItem[] }
  | { type: 'callout'; variant: 'info' | 'tip' | 'warning' | 'danger'; title: string; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] };

export interface DocPage {
  slug: string;
  section: string;
  title: string;
  description: string;
  blocks: DocBlock[];
}

export const DOC_SECTIONS = [
  'Introduction',
  'User Guide',
  'Server Administration',
  'Architecture & Security',
  'Developer Reference',
  'Community & Support',
] as const;
