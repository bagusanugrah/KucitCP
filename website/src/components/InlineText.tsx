import React from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Globe,
  Network,
  Mail,
  Database,
  Users,
  Package,
  Clock,
  Archive,
  Shield,
  ShieldCheck,
  FolderOpen,
  FolderPlus,
  Server,
  Terminal,
  LogOut,
  Search,
  Sun,
  Moon,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  Save,
  Rocket,
  Lock,
  KeyRound,
  FileText,
  FileCode2,
  PauseCircle,
  PlayCircle,
  Play,
  Square,
  RotateCw,
  RotateCcw,
  Ban,
  List,
  Settings,
  Settings2,
  Upload,
  Download,
  Home,
  ArrowUp,
  Eye,
  Bookmark,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, { icon: LucideIcon; label: string }> = {
  LayoutDashboard: { icon: LayoutDashboard, label: 'Overview' },
  Globe: { icon: Globe, label: 'Web & SSL' },
  Network: { icon: Network, label: 'DNS Zones' },
  Mail: { icon: Mail, label: 'Mail Server' },
  Database: { icon: Database, label: 'Databases' },
  Users: { icon: Users, label: 'Users' },
  Package: { icon: Package, label: 'Packages' },
  Clock: { icon: Clock, label: 'Cron Jobs' },
  Archive: { icon: Archive, label: 'Backups' },
  Shield: { icon: Shield, label: 'Shield / Firewall' },
  ShieldCheck: { icon: ShieldCheck, label: "Let's Encrypt SSL" },
  FolderOpen: { icon: FolderOpen, label: 'File Manager' },
  FolderPlus: { icon: FolderPlus, label: 'New Folder' },
  Server: { icon: Server, label: 'Server & Config' },
  Terminal: { icon: Terminal, label: 'SSH Terminal' },
  LogOut: { icon: LogOut, label: 'Disconnect SSH' },
  Search: { icon: Search, label: 'Search' },
  Sun: { icon: Sun, label: 'Light mode' },
  Moon: { icon: Moon, label: 'Dark mode' },
  PanelLeftClose: { icon: PanelLeftClose, label: 'Collapse sidebar' },
  Plus: { icon: Plus, label: 'Add' },
  RefreshCw: { icon: RefreshCw, label: 'Refresh' },
  Edit3: { icon: Edit3, label: 'Edit' },
  Trash2: { icon: Trash2, label: 'Delete' },
  Save: { icon: Save, label: 'Save' },
  Rocket: { icon: Rocket, label: 'Deploy App Runtime' },
  Lock: { icon: Lock, label: 'Custom SSL' },
  KeyRound: { icon: KeyRound, label: 'Keys / DKIM' },
  FileText: { icon: FileText, label: 'Logs' },
  FileCode2: { icon: FileCode2, label: 'Config Editor' },
  PauseCircle: { icon: PauseCircle, label: 'Suspend' },
  PlayCircle: { icon: PlayCircle, label: 'Unsuspend' },
  Play: { icon: Play, label: 'Start' },
  Square: { icon: Square, label: 'Stop' },
  RotateCw: { icon: RotateCw, label: 'Restart' },
  RotateCcw: { icon: RotateCcw, label: 'Restore' },
  Ban: { icon: Ban, label: 'Ban IP' },
  List: { icon: List, label: 'Manage Records' },
  Settings: { icon: Settings, label: 'Server Settings' },
  Settings2: { icon: Settings2, label: 'Exclusions' },
  Upload: { icon: Upload, label: 'Upload' },
  Download: { icon: Download, label: 'Download / Updates' },
  Home: { icon: Home, label: 'Home directory' },
  ArrowUp: { icon: ArrowUp, label: 'Parent directory' },
  Eye: { icon: Eye, label: 'Toggle password visibility' },
  Bookmark: { icon: Bookmark, label: 'Saved Servers' },
  ArrowRight: { icon: ArrowRight, label: 'Connect' },
};

// Matches: `code` | {icon:Name} | **bold** | [label](url)
const TOKEN_RE = /(`[^`]+`|\{icon:[A-Za-z0-9]+\}|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

export function InlineText({ text }: { text: string }) {
  const parts = text.split(TOKEN_RE);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;

        if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
          return (
            <code key={idx} className="inline-code">
              {part.slice(1, -1)}
            </code>
          );
        }

        if (part.startsWith('{icon:') && part.endsWith('}')) {
          const name = part.slice(6, -1);
          const entry = ICON_MAP[name];
          if (!entry) return <span key={idx}>{part}</span>;
          const Icon = entry.icon;
          return (
            <span
              key={idx}
              className="ui-icon-badge"
              title={entry.label}
              aria-label={entry.label}
            >
              <Icon className="w-3 h-3 stroke-[2.2]" />
            </span>
          );
        }

        if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
          return (
            <strong key={idx} className="font-semibold text-[var(--fg)]">
              {part.slice(2, -2)}
            </strong>
          );
        }

        if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
          const sep = part.indexOf('](');
          const label = part.slice(1, sep);
          const href = part.slice(sep + 2, -1);
          const isExternal = /^https?:\/\//.test(href);
          if (isExternal) {
            return (
              <a
                key={idx}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="ui-link"
              >
                {label}
              </a>
            );
          }
          return (
            <Link key={idx} href={href} className="ui-link">
              {label}
            </Link>
          );
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
