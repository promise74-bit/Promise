'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Facebook, Bell, Building2, ChevronDown, FileText, Megaphone, GraduationCap, Grid2X2, Home, LayoutGrid, Menu, MessageCircle, Phone, ReceiptText, School, Settings, User, Wallet, X, BookOpen } from 'lucide-react';
import HelpBot from '@/components/app/HelpBot';
import PushPrompt from '@/components/notifications/PushPrompt';
import RemoteImg from '@/components/ui/RemoteImg';
import { IMAGES } from '@/lib/images';
import InstallButton from '@/components/pwa/InstallButton';
import NotificationBell from '@/components/notifications/NotificationBell';
import SignOutButton from '@/components/dashboard/SignOutButton';
import { FundSheetProvider, useFundSheet } from '@/components/wallet/FundSheet';
import type { NavGroup } from '@/lib/app-nav';
import { FACEBOOK_URL } from '@/lib/social';

const ICONS: Record<string, any> = { phone: Phone, cap: GraduationCap, file: FileText, school: School, docs: FileText, book: BookOpen, building: Building2, grid: Grid2X2 };

type Props = { groups: NavGroup[]; name: string; email: string; userId: string; balance: number; unread: number; updateTimes: string[]; isAdmin: boolean; children: React.ReactNode };

function active(path: string, href: string) { return href === '/dashboard' ? path === '/dashboard' : path === href || path.startsWith(href + '/'); }

function SideNav({ groups, path, unread, updates, isAdmin, onNavigate }: { groups: NavGroup[]; path: string; unread: number; updates: number; isAdmin: boolean; onNavigate: () => void }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => { const g = groups.find(x => x.items.some(i => active(path, i.href))); if (g) setOpen(o => ({ ...o, [g.id]: true })); }, [path, groups]);
  const row = (href: string, label: string, Icon: any, badge?: number) => (
    <Link key={href} href={href} onClick={onNavigate} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active(path, href) ? 'bg-[#0757d5] text-white shadow-sm' : 'text-slate-700 hover:bg-white/60'}`}>
      <Icon size={18} /> <span className="flex-1">{label}</span>
      {badge ? <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{badge > 99 ? '99+' : badge}</span> : null}
    </Link>
  );
  return (
    <nav className="space-y-1 p-3">
      {row('/dashboard', 'Dashboard', Home)}
      {row('/dashboard/wallet', 'Wallet', Wallet)}
      <p className="px-3 pb-1 pt-4 text-[11px] font-black uppercase tracking-widest text-slate-400">Services</p>
      {groups.map(g => {
        const Icon = ICONS[g.icon] || Grid2X2; const isOpen = !!open[g.id]; const hasActive = g.items.some(i => active(path, i.href));
        return (
          <div key={g.id}>
            <button onClick={() => setOpen(o => ({ ...o, [g.id]: !o[g.id] }))} aria-expanded={isOpen} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition hover:bg-slate-100 ${hasActive ? 'text-[#0757d5]' : 'text-slate-700'}`}>
              <Icon size={18} /> <span className="flex-1 text-left">{g.label}</span><ChevronDown size={16} className={`transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="ml-5 mt-1 space-y-0.5 border-l border-slate-200 pl-3">
              {g.items.map(i => <Link key={i.href} href={i.href} onClick={onNavigate} className={`block rounded-lg px-3 py-2 text-[13px] font-medium ${active(path, i.href) ? 'bg-blue-50 font-bold text-[#0757d5]' : 'text-slate-600 hover:bg-slate-50'}`}>{i.label}</Link>)}
            </div>}
          </div>
        );
      })}
      <p className="px-3 pb-1 pt-4 text-[11px] font-black uppercase tracking-widest text-slate-400">Account</p>
      {row('/dashboard/orders', 'My Orders', ReceiptText)}
      {row('/dashboard/updates', 'Updates', Megaphone, updates)}
      {row('/dashboard/notifications', 'Notifications', Bell, unread)}
      {row('/dashboard/profile', 'Profile', User)}
      {row('/faq', 'FAQ', MessageCircle)}
      {row('/contact', 'Contact us', Phone)}
      {isAdmin && row('/admin', 'Admin', Settings)}
      <InstallButton />
      <a href="https://wa.me/2347058391188" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"><MessageCircle size={18} /> Help on WhatsApp</a>
      <a href={FACEBOOK_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"><Facebook size={18} /> Follow us on Facebook</a>
    </nav>
  );
}

export default function AppShell(props: Props) {
  return <FundSheetProvider balance={props.balance}><AppShellInner {...props} /></FundSheetProvider>;
}

function AppShellInner({ groups, name, email, userId, balance, unread, updateTimes, isAdmin, children }: Props) {
  const { open: openFund } = useFundSheet();
  const path = usePathname() || '/';
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); }, [path]);
  const initial = (name || email || 'U').trim()[0]?.toUpperCase() || 'U';
  const logo = <Link href="/dashboard" className="flex items-center gap-2.5"><Image src="/logo.png" alt="Promise Computer Research" width={36} height={36} className="h-9 w-9 rounded-lg object-contain" unoptimized /><span className="text-sm font-black leading-tight text-[#0b1730]">PROMISE<br /><span className="text-[10px] font-bold tracking-[.2em] text-[#0757d5]">COMPUTER RESEARCH</span></span></Link>;
  // Unread updates: anything posted in the last 14 days that this phone has not opened the Updates tab since.
  const [seen, setSeen] = useState('');
  useEffect(() => { try { setSeen(localStorage.getItem('pcr-updates-seen') || ''); } catch { /* ignore */ } }, []);
  const onUpdates = path.startsWith('/dashboard/updates');
  useEffect(() => { if (onUpdates && updateTimes[0]) { try { localStorage.setItem('pcr-updates-seen', updateTimes[0]); } catch { /* ignore */ } setSeen(updateTimes[0]); } }, [onUpdates, updateTimes]);
  const updates = onUpdates ? 0 : updateTimes.filter(t => new Date(t).getTime() > Math.max(seen ? new Date(seen).getTime() : 0, Date.now() - 14 * 86400_000)).length;
  const bottom = [{ href: '/dashboard', label: 'Home', Icon: Home, badge: 0 }, { href: '/dashboard/orders', label: 'Orders', Icon: ReceiptText, badge: 0 }, { href: '/dashboard/updates', label: 'Updates', Icon: Megaphone, badge: updates }, { href: '/dashboard/wallet', label: 'Wallet', Icon: Wallet, badge: 0 }, { href: '/dashboard/profile', label: 'Profile', Icon: User, badge: 0 }];

  return (
    <div className="relative isolate min-h-screen bg-slate-50">
      <div className="app-backdrop" aria-hidden="true"><RemoteImg src={IMAGES.backdrop} /></div>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 print:!hidden overflow-y-auto border-r border-white/70 glass-strong lg:block">
        <div className="sticky top-0 z-10 border-b border-white/60 bg-white/40 p-4 backdrop-blur-xl">{logo}</div>
        <SideNav groups={groups} path={path} unread={unread} updates={updates} isAdmin={isAdmin} onNavigate={() => {}} />
      </aside>

      {drawer && <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawer(false)} />
        <div className="absolute inset-y-0 left-0 w-[85%] max-w-xs overflow-y-auto glass-strong shadow-2xl">
          <div className="sticky top-0 flex items-center justify-between border-b border-white/60 bg-white/40 p-4 backdrop-blur-xl">{logo}<button onClick={() => setDrawer(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-slate-100"><X size={20} /></button></div>
          <SideNav groups={groups} path={path} unread={unread} updates={updates} isAdmin={isAdmin} onNavigate={() => setDrawer(false)} />
        </div></div>}

      <div className="lg:pl-72 print:!pl-0">
        <header className="sticky top-0 z-30 flex h-14 print:!hidden items-center gap-3 border-b border-white/70 glass px-3 sm:px-6">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"><Menu size={22} /></button>
          <div className="lg:hidden">{logo}</div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button type="button" onClick={openFund} aria-label="Fund wallet" className="flex items-center gap-2 rounded-xl bg-[#0757d5] px-3 py-1.5 text-white shadow-sm"><Wallet size={16} /><span className="text-sm font-black">₦{balance.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span className="hidden rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-bold sm:inline">+ Fund</span></button>
            <NotificationBell userId={userId} initialUnread={unread} />
            <details className="relative"><summary className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full bg-[#0b1730] text-sm font-black text-white">{initial}</summary>
              <div className="absolute right-0 mt-2 w-56 rounded-2xl glass-strong p-2 shadow-xl">
                <div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-sm font-bold">{name || 'My account'}</p><p className="truncate text-xs text-slate-500">{email}</p></div>
                <Link href="/dashboard/profile" className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50">Profile</Link>
                <Link href="/" className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50">Website home</Link>
                <div className="px-1 pt-1"><SignOutButton /></div>
              </div></details>
          </div>
        </header>
        <main className="app-main mx-auto max-w-6xl px-3 pb-20 pt-5 sm:px-6 lg:pb-16"><PushPrompt />{children}</main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/70 glass-strong print:hidden lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {bottom.map(({ href, label, Icon, badge }) => { const on = active(path, href); return (
            <li key={href}><Link href={href} aria-current={on ? 'page' : undefined} className={'relative flex flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[11px] font-bold transition ' + (on ? 'text-[#0757d5]' : 'text-slate-500')}>
              <span className="relative"><Icon size={22} strokeWidth={on ? 2.5 : 2} />{badge > 0 && <span className="absolute -right-2.5 -top-1.5 grid min-w-[18px] place-items-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-black leading-[14px] text-white">{badge > 9 ? '9+' : badge}</span>}</span>
              {label}{on && <i className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-[#0757d5]" />}</Link></li>); })}
        </ul>
      </nav>

      <HelpBot name={name} />
    </div>
  );
}
