import React from 'react';
import { DOC_PAGES } from '@/lib/docs-data';
import { DocsSidebar } from '@/components/DocsSidebar';
import { DocRenderer } from '@/components/DocRenderer';

export const metadata = {
  title: 'Introduction',
};

export default function DocsHomePage() {
  const page = DOC_PAGES[0];
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col lg:flex-row gap-10">
      <DocsSidebar />
      <DocRenderer page={page} />
    </div>
  );
}
