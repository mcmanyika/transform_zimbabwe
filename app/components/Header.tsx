'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import Link from 'next/link';
import RaiseAnIssueModal from './RaiseAnIssueModal';

interface HeaderProps {
  onDonateClick?: () => void;
  onContactClick?: () => void;
  startAtBottom?: boolean;
}

interface NavLinkItem {
  id: string;
  label: string;
  url: string;
  style?: 'link' | 'button';
  openInNewTab?: boolean;
  order: number;
}

const headerLinks: NavLinkItem[] = [
  { id: 'header-about', label: 'About', url: '/about', style: 'link', order: 1 },
  { id: 'header-pillars', label: 'Our Pillars', url: '/our-pillars', style: 'link', order: 2 },
  { id: 'header-priorities', label: 'Our Priorities', url: '/our-work', style: 'link', order: 3 },
  { id: 'header-news', label: 'News', url: '/news', style: 'link', order: 4 },
  { id: 'header-join', label: 'Get Involved', url: '/membership-application', style: 'button', order: 5 },
];

function isContactLink(link: NavLinkItem): boolean {
  const label = link.label.trim().toLowerCase();
  const url = link.url.trim().toLowerCase();
  return label === 'contact' || url === '#contact' || url === '/#contact';
}

export default function Header({ onContactClick }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [raiseIssueOpen, setRaiseIssueOpen] = useState(false);
  const { user, userProfile, logout } = useAuth();
  const { getTotalItems } = useCart();
  const userMenuRef = useRef<HTMLDivElement>(null);
  const cartItemCount = getTotalItems();

  const navLinks = headerLinks.filter((link) => link.style !== 'button');
  const ctaLink = headerLinks.find((link) => link.style === 'button')!;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }

    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    const openRaiseIssue = () => setRaiseIssueOpen(true);
    window.addEventListener('tz:open-raise-issue', openRaiseIssue);
    return () => window.removeEventListener('tz:open-raise-issue', openRaiseIssue);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('raise-issue') === '1') {
      setRaiseIssueOpen(true);
    }
  }, [pathname]);

  const closeRaiseIssue = () => {
    setRaiseIssueOpen(false);
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('raise-issue') === '1') {
      params.delete('raise-issue');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname || '/');
    }
  };

  return (
    <>
    <header className="safe-top fixed left-0 right-0 top-0 z-50 border-b border-white/10 bg-[#0b2f6b] shadow-[0_8px_28px_rgba(7,26,58,0.45)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 hover:opacity-90 transition-opacity">
          <img
            src="/images/logo.png"
            alt="Transform Zimbabwe"
            className="h-9 w-9 rounded-full bg-white object-cover shadow-sm sm:h-10 sm:w-10"
          />
          <span className="font-display text-sm font-bold uppercase tracking-[0.12em] text-white sm:text-base">
            Transform Zimbabwe
          </span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => {
            if (isContactLink(link)) {
              return (
                <button
                  key={link.id}
                  onClick={(e) => {
                    e.preventDefault();
                    if (onContactClick) {
                      onContactClick();
                    } else {
                      window.location.href = '/#contact';
                    }
                  }}
                  className="text-sm font-medium text-blue-50/90 transition-colors hover:text-white"
                >
                  {link.label}
                </button>
              );
            }

            return (
              <Link
                key={link.id}
                href={link.url}
                target={link.openInNewTab ? '_blank' : undefined}
                rel={link.openInNewTab ? 'noopener noreferrer' : undefined}
                className="text-sm font-medium text-blue-50/90 transition-colors hover:text-white"
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/cart"
            className="relative hidden rounded-md p-1.5 text-blue-50/90 hover:bg-white/10 hover:text-white transition-colors sm:inline-flex"
            aria-label="Shopping cart"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            {cartItemCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0b2f6b]">
                {cartItemCount > 9 ? '9+' : cartItemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="relative hidden md:block" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 transition-colors"
              >
                <span>{userProfile?.name || user.email?.split('@')[0] || 'Account'}</span>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#0b2f6b] shadow-xl">
                  <div className="py-1">
                    <Link href="/dashboard" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-blue-50/90 hover:bg-white/10 hover:text-white">
                      Dashboard
                    </Link>
                    <Link href="/dashboard/profile" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-blue-50/90 hover:bg-white/10 hover:text-white">
                      Profile
                    </Link>
                    <hr className="my-1 border-white/10" />
                    <button
                      onClick={() => {
                        logout();
                        setUserMenuOpen(false);
                      }}
                      className="block w-full px-4 py-2 text-left text-sm text-blue-50/90 hover:bg-white/10 hover:text-white"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-full border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 transition-colors md:inline-flex"
            >
              Sign In
            </Link>
          )}

          <Link
            href={ctaLink.url}
            className="hidden rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0b2f6b] shadow-sm transition hover:bg-blue-50 md:inline-flex"
          >
            {ctaLink.label}
          </Link>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-white hover:bg-white/10 md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-white/10 bg-[#0b2f6b] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => {
              if (isContactLink(link)) {
                return (
                  <button
                    key={link.id}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (onContactClick) onContactClick();
                      else window.location.href = '/#contact';
                    }}
                    className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-blue-50 hover:bg-white/10"
                  >
                    {link.label}
                  </button>
                );
              }
              return (
                <Link
                  key={link.id}
                  href={link.url}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-blue-50 hover:bg-white/10"
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href={ctaLink.url}
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 rounded-full bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#0b2f6b]"
            >
              {ctaLink.label}
            </Link>
            {user ? (
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-blue-50 hover:bg-white/10"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-blue-50 hover:bg-white/10"
              >
                Sign In
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
    <RaiseAnIssueModal isOpen={raiseIssueOpen} onClose={closeRaiseIssue} />
    </>
  );
}
