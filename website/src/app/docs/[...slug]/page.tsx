import React from 'react';
import { notFound } from 'next/navigation';
import { DOC_PAGES, getDocBySlug } from '@/lib/docs-data';
import { DocsSidebar } from '@/components/DocsSidebar';
import { DocRenderer } from '@/components/DocRenderer';

export async function generateStaticParams() {
  return DOC_PAGES.filter((p) => p.slug !== 'introduction').map((p) => ({
    slug: p.slug.split('/'),
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const page = getDocBySlug(slug);
  return {
    title: page ? page.title : 'Not Found',
    description: page?.description,
  };
}

export default async function DocSlugPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const page = getDocBySlug(slug);
  if (!page) notFound();
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col lg:flex-row gap-10">
      <DocsSidebar />
      <DocRenderer page={page} />
    </div>
  );
}
