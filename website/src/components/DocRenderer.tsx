import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Info, Lightbulb, AlertTriangle, AlertOctagon } from 'lucide-react';
import { DocPage, getNeighbors } from '@/lib/docs-data';
import { CodeBlock } from './CodeBlock';
import { InlineText } from './InlineText';
import { DocToc } from './DocToc';

export function DocRenderer({ page }: { page: DocPage }) {
  const { prev, next } = getNeighbors(page.slug);
  const headings = page.blocks
    .filter((b): b is Extract<typeof b, { type: 'h2' | 'h3' }> => b.type === 'h2' || b.type === 'h3')
    .map((h) => ({ id: h.id, text: h.text, level: h.type }));

  return (
    <div className="flex-1 min-w-0 flex gap-10">
      <article className="flex-1 min-w-0 max-w-3xl">
        <div className="space-y-2 pb-6 border-b border-[var(--border)]">
          <div className="text-xs font-mono uppercase tracking-widest text-copper-600 dark:text-copper-400">
            {page.section}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            <InlineText text={page.title} />
          </h1>
          <p className="text-base text-[var(--muted)] leading-relaxed">
            <InlineText text={page.description} />
          </p>
        </div>

        <div className="pt-6 space-y-5 text-[15px] leading-[1.75]">
          {page.blocks.map((block, idx) => {
            if (block.type === 'p') {
              return (
                <p key={idx} className="text-[var(--fg)]/90">
                  <InlineText text={block.text} />
                </p>
              );
            }
            if (block.type === 'h2') {
              return (
                <h2
                  key={idx}
                  id={block.id}
                  className="scroll-mt-24 text-[22px] sm:text-2xl font-bold tracking-tight pt-6 mt-2 border-t border-[var(--border)]/60"
                >
                  <a href={`#${block.id}`} className="group hover:text-[var(--fg)]">
                    <InlineText text={block.text} />
                    <span className="ml-2 text-copper-500/0 group-hover:text-copper-500/70 transition-colors font-normal">
                      #
                    </span>
                  </a>
                </h2>
              );
            }
            if (block.type === 'h3') {
              return (
                <h3
                  key={idx}
                  id={block.id}
                  className="scroll-mt-24 text-lg font-bold tracking-tight pt-2 text-[var(--fg)]"
                >
                  <InlineText text={block.text} />
                </h3>
              );
            }
            if (block.type === 'code') {
              return (
                <CodeBlock
                  key={idx}
                  code={block.code}
                  language={block.language}
                  title={block.title}
                  output={block.output}
                />
              );
            }
            if (block.type === 'ordered') {
              return (
                <ol
                  key={idx}
                  className="space-y-3 pl-6 list-decimal marker:text-[var(--muted)] marker:font-semibold text-[var(--fg)]/90"
                >
                  {block.items.map((item, i) => {
                    const text = typeof item === 'string' ? item : item.text;
                    const subitems = typeof item === 'string' ? undefined : item.subitems;
                    return (
                      <li key={i} className="pl-1">
                        <span>
                          <InlineText text={text} />
                        </span>
                        {subitems && subitems.length > 0 && (
                          <ul className="mt-2 space-y-1.5 pl-5 list-disc marker:text-zinc-500 text-[var(--fg)]/85">
                            {subitems.map((sub, sIdx) => (
                              <li key={sIdx}>
                                <InlineText text={sub} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              );
            }
            if (block.type === 'list') {
              return (
                <ul
                  key={idx}
                  className="space-y-2 pl-5 list-disc marker:text-zinc-500 text-[var(--fg)]/90"
                >
                  {block.items.map((item, i) => {
                    const text = typeof item === 'string' ? item : item.text;
                    const subitems = typeof item === 'string' ? undefined : item.subitems;
                    return (
                      <li key={i}>
                        <InlineText text={text} />
                        {subitems && subitems.length > 0 && (
                          <ul className="mt-1.5 space-y-1 pl-5 list-[circle] marker:text-zinc-500 text-[var(--fg)]/85">
                            {subitems.map((sub, sIdx) => (
                              <li key={sIdx}>
                                <InlineText text={sub} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              );
            }
            if (block.type === 'table') {
              return (
                <div key={idx} className="site-card overflow-hidden my-5">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/60">
                        <tr className="text-xs uppercase tracking-wider text-[var(--muted)]">
                          {block.headers.map((h) => (
                            <th key={h} className="px-4 py-3 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)] text-xs sm:text-sm">
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--surface-2)]/30 transition-colors">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-4 py-3 align-top ${
                                  cIdx === 0 ? 'font-medium text-[var(--fg)] whitespace-nowrap' : 'text-[var(--muted)]'
                                }`}
                              >
                                <InlineText text={cell} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            }
            if (block.type === 'callout') {
              const cfg = {
                info: { icon: Info, cls: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400' },
                tip: { icon: Lightbulb, cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
                warning: { icon: AlertTriangle, cls: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400' },
                danger: { icon: AlertOctagon, cls: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400' },
              }[block.variant];
              const Icon = cfg.icon;
              return (
                <div key={idx} className={`rounded-xl border p-4 flex gap-3 my-4 ${cfg.cls}`}>
                  <Icon className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-bold">{block.title}</div>
                    <p className="text-[13.5px] text-[var(--fg)]/85 leading-relaxed">
                      <InlineText text={block.text} />
                    </p>
                  </div>
                </div>
              );
            }
            return null;
          })}
        </div>

        {/* Prev / Next Navigation */}
        <div className="mt-12 pt-6 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-3">
          {prev ? (
            <Link
              href={prev.slug === 'introduction' ? '/docs' : `/docs/${prev.slug}`}
              className="site-card p-4 hover:border-copper-500/40 transition-colors flex items-center gap-3"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--muted)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--muted)]">Previous page</div>
                <div className="text-sm font-semibold text-copper-600 dark:text-copper-400 truncate">
                  {prev.title}
                </div>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {next && (
            <Link
              href={`/docs/${next.slug}`}
              className="site-card p-4 hover:border-copper-500/40 transition-colors flex items-center justify-end gap-3 text-right"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--muted)]">Next page</div>
                <div className="text-sm font-semibold text-copper-600 dark:text-copper-400 truncate">
                  {next.title}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
            </Link>
          )}
        </div>
      </article>

      <DocToc headings={headings} />
    </div>
  );
}
