'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';

type Token = { text: string; cls?: string };

function highlightBashLine(line: string): Token[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return [{ text: line, cls: 'tok-cmt' }];
  }

  const tokens: Token[] = [];
  const re = /("[^"]*"|'[^']*'|`[^`]*`|\$[A-Za-z_][A-Za-z0-9_]*|\$\{[^}]+\}|--?[A-Za-z0-9-]+|\/[A-Za-z0-9._\-\/*]+|\b(?:sudo|curl|wget|bash|sh|chmod|mkdir|cp|mv|rm|cat|tee|ls|cd|grep|awk|sed|tar|ufw|systemctl|journalctl|nginx|certbot|rndc|git|npm|node|powershell|winget|irm|iex|python3|apt-get|apt|dnf|mariadb|mysql|psql|crontab|tail|head|echo|printf|test|for|do|done|if|then|fi|export|set|source|exit)\b)/g;

  let last = 0;
  let m: RegExpExecArray | null;
  let isFirstWord = true;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      tokens.push({ text: line.slice(last, m.index) });
    }
    const tok = m[0];
    let cls = 'tok-cmd';
    if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) cls = 'tok-str';
    else if (tok.startsWith('$')) cls = 'tok-var';
    else if (tok.startsWith('-')) cls = 'tok-flag';
    else if (tok.startsWith('/')) cls = 'tok-path';
    else if (isFirstWord) cls = 'tok-cmd';
    else cls = 'tok-kw';
    tokens.push({ text: tok, cls });
    isFirstWord = false;
    last = re.lastIndex;
  }
  if (last < line.length) {
    tokens.push({ text: line.slice(last) });
  }
  return tokens;
}

function highlightJsonLine(line: string): Token[] {
  const tokens: Token[] = [];
  const re = /("(?:\\.|[^"])*"\s*:|"(?:\\.|[^"])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) tokens.push({ text: line.slice(last, m.index), cls: 'tok-punct' });
    const tok = m[0];
    if (tok.endsWith(':')) {
      const colonIdx = tok.lastIndexOf(':');
      tokens.push({ text: tok.slice(0, colonIdx), cls: 'tok-key' });
      tokens.push({ text: tok.slice(colonIdx), cls: 'tok-punct' });
    } else if (tok.startsWith('"')) {
      tokens.push({ text: tok, cls: 'tok-str' });
    } else if (/^(true|false|null)$/.test(tok)) {
      tokens.push({ text: tok, cls: 'tok-kw' });
    } else {
      tokens.push({ text: tok, cls: 'tok-num' });
    }
    last = re.lastIndex;
  }
  if (last < line.length) tokens.push({ text: line.slice(last), cls: 'tok-punct' });
  return tokens;
}

function highlightConfLine(line: string): Token[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#') || trimmed.startsWith(';')) {
    return [{ text: line, cls: 'tok-cmt' }];
  }
  const m = line.match(/^(\s*)([A-Za-z_][A-Za-z0-9_.-]*)(\s*=\s*|\s+)(.*)$/);
  if (!m) return [{ text: line }];
  const [, indent, key, sep, val] = m;
  return [
    { text: indent },
    { text: key, cls: 'tok-cmd' },
    { text: sep, cls: 'tok-punct' },
    { text: val, cls: /^\d/.test(val) ? 'tok-num' : 'tok-var' },
  ];
}

function highlightOutputLine(line: string): Token[] {
  if (/^\s*(error|fail|failed|fatal|denied|refused)/i.test(line)) {
    return [{ text: line, cls: 'tok-out-err' }];
  }
  if (/^\s*(active|ok|success|listening|connected|enabled|syntax is ok|test is successful|200 )/i.test(line)) {
    return [{ text: line, cls: 'tok-out-ok' }];
  }
  return [{ text: line, cls: 'tok-out-dim' }];
}

function highlightCode(code: string, language: string, isOutput?: boolean): Token[][] {
  const lang = language.toLowerCase();
  const lines = code.trimEnd().split('\n');
  return lines.map((line) => {
    if (isOutput || lang === 'output' || lang === 'text' || lang === 'log') {
      return highlightOutputLine(line);
    }
    if (lang === 'json') return highlightJsonLine(line);
    if (lang === 'nginx' || lang === 'conf' || lang === 'ini' || lang === 'systemd' || lang === 'env' || lang === 'ssh') {
      return highlightConfLine(line);
    }
    return highlightBashLine(line);
  });
}

export function CodeBlock({
  code,
  language = 'bash',
  title,
  output = false,
}: {
  code: string;
  language?: string;
  title?: string;
  output?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const label = output ? 'output' : title && title.toLowerCase() !== 'terminal' ? title : language;
  const lines = useMemo(() => highlightCode(code.trim(), language, output), [code, language, output]);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(code.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="group relative my-4 rounded-xl overflow-hidden border border-white/[0.08] bg-[#141417] text-[#e4e4e7] shadow-md">
      <div className="absolute top-2.5 right-3 flex items-center gap-2 z-10">
        <span className="text-[11px] font-mono text-zinc-500 select-none">
          {label}
        </span>
        {!output && (
          <button
            onClick={onCopy}
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 border border-white/[0.08] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
            title="Copy code"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                Copy
              </>
            )}
          </button>
        )}
      </div>
      <pre className="px-5 py-4 pr-20 overflow-x-auto text-[13px] leading-[1.7] font-mono">
        <code>
          {lines.map((tokens, lineIdx) => (
            <div key={lineIdx} className="min-h-[1.35em]">
              {tokens.length === 0
                ? ' '
                : tokens.map((tok, tokIdx) =>
                    tok.cls ? (
                      <span key={tokIdx} className={tok.cls}>
                        {tok.text}
                      </span>
                    ) : (
                      <React.Fragment key={tokIdx}>{tok.text}</React.Fragment>
                    )
                  )}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
