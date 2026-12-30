export type { DocBlock, DocListItem, DocPage } from './docs/types';
export { DOC_SECTIONS } from './docs/types';

import { DocPage } from './docs/types';
import { INTRO_PAGES } from './docs/intro';
import { USER_GUIDE_PAGES } from './docs/user-guide';
import { SERVER_ADMIN_PAGES } from './docs/server-admin';
import { ARCH_REF_COMMUNITY_PAGES } from './docs/architecture-ref';

export const DOC_PAGES: DocPage[] = [
  ...INTRO_PAGES,
  ...USER_GUIDE_PAGES,
  ...SERVER_ADMIN_PAGES,
  ...ARCH_REF_COMMUNITY_PAGES,
];

export function getDocBySlug(slugParts?: string[]): DocPage | undefined {
  const target = !slugParts || slugParts.length === 0 ? 'introduction' : slugParts.join('/');
  return DOC_PAGES.find((p) => p.slug === target);
}

export function getNeighbors(slug: string) {
  const idx = DOC_PAGES.findIndex((p) => p.slug === slug);
  return {
    prev: idx > 0 ? DOC_PAGES[idx - 1] : null,
    next: idx >= 0 && idx < DOC_PAGES.length - 1 ? DOC_PAGES[idx + 1] : null,
  };
}
