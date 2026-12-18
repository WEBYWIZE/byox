import React, { useState, useRef, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useScroll,
  useInView,
} from 'framer-motion';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Handshake,
  Headphones,
  Layers,
  LayoutDashboard,
  Lock,
  Menu,
  MessageSquare,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingCart,
  Timer,
  UserCheck,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { ByoxLogo, InstagramBadgeIcon, PlatformIcon } from './BrandMark';
import {
  CATALOG_PACKAGES,
  USDT_FEE_PERCENT,
  USDT_MIN_DEPOSIT_USD,
  formatUsd,
} from '../data/catalog';
import { CatalogPackage, ServiceCategory, UserProfile } from '../types';

const HERO_ART = '/src/assets/images/byox_hero_visual_1797616559241.jpg';
const DARK_WAVE_ART = '/src/assets/images/byox_dashboard_banner_1797616560389.jpg';
const WELCOME_MEMOJI = '/assets/aistudio/images_e240c2ff.jpg';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface LandingPageProps {
  userProfile: UserProfile | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onGoToDashboard: (section?: string) => void;
  onSelectPackage: (pkg: CatalogPackage) => void;
}

const AnimatedCounter: React.FC<{ target: number; suffix?: string; decimals?: number }> = ({
  target,
  suffix = '',
  decimals = 0,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const duration = 1200;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(target * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString('en-US')}
      {suffix}
    </span>
  );
};

const MARQUEE_ITEMS = [
  'Meta Black Hat Agency · $20',
  '1 + 3 Free Replacements',
  'FB Account + Mail · $10',
  'FB Page Ready · $5',
  'Standard BM · $5',
  '250 Limit BM · $20',
  '2K Verified BM · $50',
  'USDT TRC20 & BEP20 Only',
  'Trading · Stock · Forex · Games · Health',
];

const FAQS = [
  {
    q: 'How fast are agency ad accounts and BMs delivered?',
    a: 'Self-service orders are submitted the moment you confirm from your USDT wallet. Verified Meta Black Hat Agency accounts, FB profiles with mail, pages, and BMs are delivered in under 10 to 30 minutes.',
  },
  {
    q: 'How does the $20 Meta Black Hat Agency Account with 3 replacements work?',
    a: 'Each $20 USDT package includes 1 active Meta agency ad account plus 3 full replacement credits (4 accounts total). If an account is disabled, click Replace inside your BYOX dashboard to request a fresh account immediately.',
  },
  {
    q: 'Which niches and assets are supported?',
    a: 'We support Trading, Stock market, Forex, Games, Health, and more. You can also order FB Accounts with Mail ($10), FB Pages ($5), Standard BMs ($5), 250 Limit BMs ($20), and 2K Verified BMs ($50).',
  },
  {
    q: 'Which payment methods are accepted?',
    a: 'BYOX accepts USDT deposits exclusively via Tron (TRC20) and BNB Smart Chain (BEP20). Deposits carry a flat 5% gateway fee with a $100 minimum and are verified via your Transaction ID (TxID).',
  },
];

type PolicyKey = 'terms' | 'replacement' | 'refund' | 'privacy';

const POLICY_DOCS: Record<
  PolicyKey,
  { title: string; subtitle: string; points: string[] }
> = {
  terms: {
    title: 'Terms of Service',
    subtitle: 'Standard operating terms for BYOX agency clients and resellers.',
    points: [
      'All Meta agency ad accounts, FB assets, and Business Managers are delivered exclusively through your verified BYOX dashboard.',
      'Clients must follow Meta advertising compliance and submit accurate Business Manager (BM) IDs during checkout.',
      'Account sharing credentials and wallet balances remain the responsibility of the authenticated account holder.',
      'BYOX reserves the right to pause or suspend accounts involved in chargebacks, falsified TxIDs, or abuse of the replacement desk.',
    ],
  },
  replacement: {
    title: 'Replacement Policy',
    subtitle: '1 active account + 3 replacement credits on Meta Black Hat Agency packages.',
    points: [
      'Every $20 USDT Meta Black Hat Agency Account package includes 1 active ad account plus 3 replacement credits (4 accounts total).',
      'If an issued account becomes restricted or disabled, submit a replacement request directly from your Accounts tab.',
      'Each approved replacement deducts 1 credit from that line and provisions a fresh agency ID to your linked BM(s).',
      'FB Assets ($5–$10) and Business Managers ($5–$50) include delivery-verification support if access fails upon handoff.',
    ],
  },
  refund: {
    title: 'USDT Deposit & Refund Policy',
    subtitle: 'On-chain settlement terms for TRC20 and BEP20 wallet top-ups.',
    points: [
      'BYOX exclusively accepts USDT on Tron (TRC20) and BNB Smart Chain (BEP20) networks. Always double-check the network before sending.',
      'Deposits require a minimum of $100 USDT and carry a flat 5% gateway fee. Wallet credits are finalized after TxID verification.',
      'Unspent wallet balances are non-reversible once confirmed on-chain; unused funds may be applied toward any BYOX service package.',
      'Orders unable to be fulfilled by our provisioning desk are automatically credited back to your BYOX USDT wallet balance.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How BYOX safeguards client accounts, BM IDs, and activity records.',
    points: [
      'We collect only the information required to run your workspace: email address, display name, submitted BM IDs, and transaction references.',
      'Your Business Manager IDs and order histories are strictly private to your account and authorized BYOX fulfillment admins.',
      'We never sell client lists, campaign niches, or spending data to third-party networks or advertisers.',
      'Authentication and real-time storage run over encrypted Firebase services with role-based access rules.',
    ],
  },
};

export const LandingPage: React.FC<LandingPageProps> = ({
  userProfile,
  onOpenAuth,
  onGoToDashboard,
  onSelectPackage,
}) => {
  const [serviceFilter, setServiceFilter] = useState<'All' | ServiceCategory>('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openNavMenu, setOpenNavMenu] = useState<'services' | 'more' | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoReplaced, setDemoReplaced] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const [heroDesk, setHeroDesk] = useState<'agency' | 'fb_accounts' | 'fb_pages' | 'bms'>('agency');
  const [taglineIdx, setTaglineIdx] = useState(0);
  const [serviceSlideIdx, setServiceSlideIdx] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);

  const HERO_TAGLINES = [
    'Scale Without Limits.',
    'Stay Always Active.',
    'Own Every Campaign.',
  ];

  useEffect(() => {
    const id = window.setInterval(() => {
      setTaglineIdx((prev) => (prev + 1) % HERO_TAGLINES.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, [HERO_TAGLINES.length]);

  const handleCardSpotlight = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const scrollSliderTo = (index: number, count: number) => {
    const el = sliderRef.current;
    if (!el || count <= 0) return;
    const safeIdx = ((index % count) + count) % count;
    const card = el.children[safeIdx] as HTMLElement | undefined;
    if (card) {
      el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: 'smooth' });
    }
    setServiceSlideIdx(safeIdx);
  };

  // Scroll parallax for hero art
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const artY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const artScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

  // Interactive 3D mouse-tracking tilt for the hero dashboard preview
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-8, 6]), {
    stiffness: 180,
    damping: 22,
  });
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [6, -6]), {
    stiffness: 180,
    damping: 22,
  });

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleHeroMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const filteredPackages =
    serviceFilter === 'All'
      ? CATALOG_PACKAGES
      : CATALOG_PACKAGES.filter((p) => p.category === serviceFilter);

  useEffect(() => {
    setServiceSlideIdx(0);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [serviceFilter]);

  useEffect(() => {
    if (sliderPaused || filteredPackages.length <= 1) return;
    const id = window.setInterval(() => {
      setServiceSlideIdx((prev) => {
        const next = (prev + 1) % filteredPackages.length;
        const el = sliderRef.current;
        if (el) {
          const card = el.children[next] as HTMLElement | undefined;
          if (card) {
            el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: 'smooth' });
          }
        }
        return next;
      });
    }, 4200);
    return () => window.clearInterval(id);
  }, [sliderPaused, filteredPackages.length]);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.trim() || !contactMessage.trim()) return;
    setContactSent(true);
    setContactEmail('');
    setContactMessage('');
  };

  return (
    <div className="min-h-screen bg-white text-[#070B14] overflow-x-hidden">
      {/* === Floating Rounded-Pill Agency Header === */}
      <header className="sticky top-0 z-40 px-2.5 sm:px-6 pt-2.5 sm:pt-4 pointer-events-none">
        <div
          onMouseLeave={() => setOpenNavMenu(null)}
          className="pointer-events-auto relative max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-7 h-[56px] sm:h-[72px] rounded-full bg-white/96 backdrop-blur-xl border border-slate-200/80 shadow-[0_14px_44px_-16px_rgba(7,11,20,0.18)] flex items-center justify-between gap-2 sm:gap-6"
        >
          {/* Left Brand */}
          <a
            href="#home"
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0052FF] rounded-full"
            aria-label="BYOX Home"
          >
            <ByoxLogo compact />
          </a>

          {/* Center Clean Navigation with Animated Dropdowns */}
          <nav className="hidden lg:flex items-center gap-7 xl:gap-8 text-[15px] font-medium text-[#070B14]">
            {/* Services Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenNavMenu('services')}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenNavMenu((prev) => (prev === 'services' ? null : 'services'))
                }
                className="inline-flex items-center gap-1.5 py-2 hover:text-[#0052FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Services</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                    openNavMenu === 'services' ? 'rotate-180 text-[#0052FF]' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {openNavMenu === 'services' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="absolute left-0 top-full pt-3 w-[310px] z-50"
                  >
                    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_24px_60px_-20px_rgba(7,11,20,0.22)] p-2 space-y-0.5">
                      {[
                        {
                          id: 'meta-blackhat-agency',
                          title: 'Meta Agency Account',
                          sub: '$20 · 1 active + 3 repl.',
                          icon: ShoppingCart,
                        },
                        {
                          id: 'fb-account-mail',
                          title: 'FB Account with Mail',
                          sub: '$10 · Full email access',
                          icon: UserCheck,
                        },
                        {
                          id: 'fb-page-ready',
                          title: 'FB Page',
                          sub: '$5 · Clean ready status',
                          icon: Flag,
                        },
                        {
                          id: 'meta-bm-standard',
                          title: 'Business Managers (BM)',
                          sub: '$5 / $20 / $50 · 3 tiers',
                          icon: Building2,
                        },
                      ].map((item) => {
                        const pkg = CATALOG_PACKAGES.find((p) => p.id === item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setOpenNavMenu(null);
                              if (pkg) onSelectPackage(pkg);
                            }}
                            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#F4F7FC] transition-colors text-left cursor-pointer"
                          >
                            <div className="w-9 h-9 rounded-xl bg-[#EEF4FF] text-[#0052FF] flex items-center justify-center shrink-0">
                              <item.icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#070B14] truncate">
                                {item.title}
                              </div>
                              <div className="text-xs font-medium text-slate-500 tabular-nums truncate mt-0.5">
                                {item.sub}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <a
              href="#accounts"
              className="py-2 hover:text-[#0052FF] transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#why"
              className="py-2 hover:text-[#0052FF] transition-colors whitespace-nowrap shrink-0"
            >
              About Us
            </a>
            <a
              href="#support"
              className="py-2 hover:text-[#0052FF] transition-colors whitespace-nowrap shrink-0"
            >
              Support
            </a>

            {/* More Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenNavMenu('more')}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenNavMenu((prev) => (prev === 'more' ? null : 'more'))
                }
                className="inline-flex items-center gap-1.5 py-2 hover:text-[#0052FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>More</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                    openNavMenu === 'more' ? 'rotate-180 text-[#0052FF]' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {openNavMenu === 'more' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="absolute right-0 top-full pt-3 w-[220px] z-50"
                  >
                    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_24px_60px_-20px_rgba(7,11,20,0.22)] p-2 space-y-0.5 text-sm">
                      <a
                        href="#support"
                        onClick={() => setOpenNavMenu(null)}
                        className="block px-3.5 py-2.5 rounded-xl font-medium text-[#070B14] hover:bg-[#F4F7FC] hover:text-[#0052FF] transition-colors"
                      >
                        FAQ &amp; Help Center
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenNavMenu(null);
                          setActivePolicy('terms');
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl font-medium text-[#070B14] hover:bg-[#F4F7FC] hover:text-[#0052FF] transition-colors cursor-pointer"
                      >
                        Terms &amp; Conditions
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenNavMenu(null);
                          setActivePolicy('privacy');
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl font-medium text-[#070B14] hover:bg-[#F4F7FC] hover:text-[#0052FF] transition-colors cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenNavMenu(null);
                          setActivePolicy('refund');
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl font-medium text-[#070B14] hover:bg-[#F4F7FC] hover:text-[#0052FF] transition-colors cursor-pointer"
                      >
                        Refund Policy
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Right Dual Pill Action Zone */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {userProfile ? (
              <>
                <button
                  type="button"
                  onClick={() => onGoToDashboard('overview')}
                  className="byox-btn-shine inline-flex items-center justify-center px-3.5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-gradient-to-b from-[#A8E624] to-[#87CC0D] hover:from-[#9FE01D] hover:to-[#79B80A] text-[#070B14] text-xs sm:text-sm font-bold shadow-[0_8px_20px_-8px_rgba(135,204,13,0.65)] transition-all whitespace-nowrap cursor-pointer"
                >
                  <span className="sm:hidden">Dashboard</span>
                  <span className="hidden sm:inline">Open Dashboard</span>
                </button>
                <a
                  href="#accounts"
                  className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-white border border-[#93C5FD] text-[#0052FF] hover:bg-[#EEF4FF] text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Accounts
                </a>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="byox-btn-shine inline-flex items-center justify-center px-3 sm:px-6 py-2 sm:py-2.5 rounded-full bg-gradient-to-b from-[#A8E624] to-[#87CC0D] hover:from-[#9FE01D] hover:to-[#79B80A] text-[#070B14] text-[11px] sm:text-sm font-bold shadow-[0_8px_20px_-8px_rgba(135,204,13,0.65)] transition-all whitespace-nowrap cursor-pointer"
                >
                  <span className="sm:hidden">Sign Up</span>
                  <span className="hidden sm:inline">Open Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center justify-center px-3 sm:px-6 py-2 sm:py-2.5 rounded-full bg-white border border-[#93C5FD] text-[#0052FF] hover:bg-[#EEF4FF] text-[11px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Login
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-200 flex items-center justify-center text-[#070B14] hover:bg-slate-50 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Animated Mobile Floating Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="pointer-events-auto lg:hidden mt-2 max-w-[1320px] mx-auto max-h-[80dvh] overflow-y-auto overscroll-contain rounded-3xl border border-slate-200/80 bg-white/98 backdrop-blur-xl shadow-[0_24px_60px_-20px_rgba(7,11,20,0.25)]"
            >
              <nav className="p-3.5 flex flex-col gap-1 text-sm font-semibold text-[#070B14]">
                {[
                  { href: '#home', label: 'Home' },
                  { href: '#accounts', label: 'Services & Pricing' },
                  { href: '#why', label: 'About Us' },
                  { href: '#support', label: 'Support & FAQ' },
                ].map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-4 py-3 rounded-2xl active:bg-[#F4F7FC] hover:bg-[#F4F7FC] hover:text-[#0052FF] transition-colors flex items-center justify-between"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </a>
                ))}

                <div className="my-2 border-t border-slate-100 pt-3 px-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-2 px-2">
                    Quick Order
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        id: 'meta-blackhat-agency',
                        title: 'Agency Account',
                        sub: '$20 · 1+3 repl.',
                        icon: ShoppingCart,
                      },
                      {
                        id: 'fb-account-mail',
                        title: 'FB Profile',
                        sub: '$10 · Full mail',
                        icon: UserCheck,
                      },
                      {
                        id: 'fb-page-ready',
                        title: 'FB Page',
                        sub: '$5 · Clean ready',
                        icon: Flag,
                      },
                      {
                        id: 'meta-bm-standard',
                        title: 'Business Manager',
                        sub: 'From $5 · 3 tiers',
                        icon: Building2,
                      },
                    ].map((svc) => {
                      const pkg = CATALOG_PACKAGES.find((p) => p.id === svc.id);
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            if (pkg) onSelectPackage(pkg);
                          }}
                          className="flex flex-col items-start gap-1 p-3 rounded-2xl bg-[#F4F7FC] active:bg-[#E7EFFD] text-left cursor-pointer transition-colors"
                        >
                          <div className="w-7 h-7 rounded-lg bg-white text-[#0052FF] flex items-center justify-center shadow-xs">
                            <svc.icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="text-xs font-bold text-[#070B14] leading-tight mt-0.5">
                            {svc.title}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {svc.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* === Hero Section with Bespoke 3D Ribbon Art + Mouse-Tracking 3D Dashboard === */}
      <section
        id="home"
        ref={heroRef}
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative pt-6 pb-10 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-24 overflow-hidden bg-white"
      >
        {/* High-res sculptural backdrop + architectural hairline grid + drifting ambient auras */}
        <motion.div
          style={{ y: artY, scale: artScale }}
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <img
            src={HERO_ART}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-50 lg:opacity-65"
          />
          {/* Balanced center radial veil for ultra-sharp centered typography */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_24%,rgba(255,255,255,0.95)_0%,rgba(255,255,255,0.74)_52%,rgba(255,255,255,0.42)_100%)]" />
          {/* Subtle architectural hairline grid */}
          <div className="byox-canvas-grid absolute inset-0 opacity-85" />
          {/* Compositor-only drifting atmospheric light auras */}
          <div className="animate-byox-ambient absolute left-[8%] top-[6%] w-[260px] sm:w-[420px] h-[200px] sm:h-[300px] rounded-full bg-[#0052FF]/16 blur-[90px] sm:blur-[110px]" />
          <div className="animate-byox-ambient-alt absolute right-[8%] top-[12%] w-[240px] sm:w-[400px] h-[180px] sm:h-[280px] rounded-full bg-[#FF5B22]/12 blur-[90px] sm:blur-[110px]" />
          <div className="animate-byox-ambient absolute left-[38%] bottom-[16%] w-[220px] sm:w-[360px] h-[160px] sm:h-[240px] rounded-full bg-[#26A17B]/12 blur-[90px] sm:blur-[105px]" />
          <div className="absolute inset-x-0 bottom-0 h-28 sm:h-32 bg-gradient-to-t from-white to-transparent" />
        </motion.div>

        <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6">
          {/* === Centered Hero Copy & Signature Memoji === */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
            className="max-w-4xl mx-auto text-center flex flex-col items-center pt-2 sm:pt-4"
          >
            {/* Animated Signature Memoji Avatar */}
            <motion.div
              initial={{ opacity: 0, scale: 0.78, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: [0, -7, 0] }}
              transition={{
                opacity: { duration: 0.5 },
                scale: { type: 'spring', stiffness: 260, damping: 20 },
                y: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
              }}
              whileHover={{ scale: 1.08, rotate: -3 }}
              className="relative mb-5 sm:mb-6"
            >
              <div
                aria-hidden="true"
                className="absolute -inset-3 rounded-[34px] bg-gradient-to-tr from-[#0052FF]/20 via-[#1B6BFF]/12 to-[#FF5B22]/18 blur-xl pointer-events-none"
              />
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-[28px] bg-white p-1.5 ring-1 ring-slate-200/80 shadow-[0_24px_56px_-18px_rgba(0,82,255,0.38)] overflow-hidden">
                <img
                  src={WELCOME_MEMOJI}
                  alt="Welcome to BYOX"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top rounded-[22px]"
                />
              </div>
            </motion.div>

            {/* Quiet centered editorial kicker */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
              className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-[#0052FF] mb-4"
            >
              <span>Meta Agency Infrastructure</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-slate-500 font-medium">Be Your Own Brand</span>
            </motion.div>

            {/* High-impact centered display headline with animated rotating tagline */}
            <h1
              className="font-display font-extrabold tracking-[-0.04em] leading-[1.04] text-[#070B14] mb-4 sm:mb-5 text-center"
              style={{ fontSize: 'clamp(2.25rem, 6.2vw, 5.15rem)', textWrap: 'balance' }}
            >
              <span className="block">Launch Faster.</span>
              <span className="relative block min-h-[1.15em] overflow-hidden mt-1">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={HERO_TAGLINES[taglineIdx]}
                    initial={{ opacity: 0, y: '70%' }}
                    animate={{ opacity: 1, y: '0%' }}
                    exit={{ opacity: 0, y: '-70%' }}
                    transition={{ duration: 0.48, ease: EASE_OUT }}
                    className="block bg-gradient-to-r from-[#0052FF] via-[#1B6BFF] to-[#FF5B22] bg-clip-text text-transparent sm:whitespace-nowrap"
                  >
                    {HERO_TAGLINES[taglineIdx]}
                  </motion.span>
                </AnimatePresence>
              </span>
            </h1>

            {/* Centered animated gradient rule */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.75, delay: 0.2, ease: EASE_OUT }}
              style={{ transformOrigin: 'center' }}
              className="h-[2px] w-16 sm:w-20 rounded-full bg-gradient-to-r from-[#0052FF] via-[#1B6BFF] to-[#FF5B22] mb-4 sm:mb-5"
            />

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.14, ease: EASE_OUT }}
              className="text-[14.5px] sm:text-lg text-slate-600 leading-relaxed max-w-[640px] mx-auto mb-6 sm:mb-8"
            >
              Built for serious media buyers and performance agencies. Get verified Meta agency ad accounts with 3 replacements included, clean FB profiles, ready pages, and Business Managers — delivered fast and settled cleanly in USDT.
            </motion.p>

            {/* Centered Primary + Secondary CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.22, ease: EASE_OUT }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 w-full sm:w-auto mb-8 sm:mb-10"
            >
              <a
                href="#accounts"
                className="byox-btn-shine group inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-[#070B14] text-white text-sm font-semibold hover:bg-[#0052FF] transition-all duration-200 shadow-[0_18px_36px_-12px_rgba(7,11,20,0.42)] hover:shadow-[0_22px_42px_-12px_rgba(0,82,255,0.48)] whitespace-nowrap"
              >
                Explore Accounts
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </a>
              <button
                type="button"
                onClick={() => (userProfile ? onGoToDashboard('overview') : onOpenAuth('signup'))}
                className="group inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-white/95 backdrop-blur text-[#070B14] border border-slate-300 text-sm font-semibold hover:border-[#070B14] hover:bg-white transition-all duration-200 whitespace-nowrap cursor-pointer"
              >
                {userProfile ? 'Open Dashboard' : 'Launch Workspace'}
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </motion.div>

            {/* Centered Real-Business Metrics Row */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.28, ease: EASE_OUT }}
              className="grid grid-cols-3 gap-3 sm:gap-12 pt-5 sm:pt-6 border-t border-slate-200/80 max-w-[540px] w-full mx-auto"
            >
              <div>
                <div className="font-display font-extrabold text-lg sm:text-2xl text-[#070B14] tabular-nums">
                  1 + 3
                </div>
                <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 leading-tight">
                  Active + repl.
                </div>
              </div>
              <div>
                <div className="font-display font-extrabold text-lg sm:text-2xl text-[#070B14] tabular-nums">
                  <AnimatedCounter target={4850} suffix="+" />
                </div>
                <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 leading-tight">
                  Assets delivered
                </div>
              </div>
              <div>
                <div className="font-display font-extrabold text-lg sm:text-2xl text-[#070B14] tabular-nums">
                  10–20m
                </div>
                <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 leading-tight">
                  Avg. BM setup
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* === Centered Wide Interactive 3D Workspace Stage === */}
          <div className="mt-10 sm:mt-14 perspective-stage flex justify-center">
            <motion.div
              initial={{ opacity: 0, y: 44, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.2, ease: EASE_OUT }}
              style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
              className="relative w-full max-w-[920px] py-4 sm:py-6"
            >
              {/* Floating Meta 3D glass tile (top-left) */}
              <div
                aria-hidden="true"
                style={{ transform: 'translateZ(50px)' }}
                className="hidden sm:flex absolute -top-2 -left-4 z-20 w-[72px] h-[72px] rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_24px_48px_-14px_rgba(0,82,255,0.34)] items-center justify-center border border-white animate-byox-float-alt"
              >
                <PlatformIcon platform="Meta" className="w-10 h-10" />
              </div>

              {/* Floating Instagram 3D glass tile (top-right) */}
              <div
                aria-hidden="true"
                style={{ transform: 'translateZ(58px)' }}
                className="hidden sm:flex absolute -top-2 -right-4 z-20 w-[68px] h-[68px] rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_24px_48px_-14px_rgba(221,42,123,0.34)] items-center justify-center border border-white animate-byox-float"
              >
                <InstagramBadgeIcon className="w-10 h-10" />
              </div>

              {/* Floating Replacement Shield chip (bottom-left) */}
              <motion.div
                aria-hidden="true"
                style={{ transform: 'translateZ(44px)' }}
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
                className="hidden lg:flex absolute -bottom-2 -left-10 z-20 items-center gap-3 px-4 py-3 rounded-2xl bg-[#070B14] text-white shadow-[0_24px_50px_-14px_rgba(7,11,20,0.55)] border border-white/10"
              >
                <div className="w-9 h-9 rounded-xl bg-[#0052FF]/25 text-[#60A5FA] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-[13px] font-bold text-white tabular-nums leading-tight">
                    $20 · 4 Accounts Total
                  </div>
                  <div className="text-[11px] text-slate-300">
                    1 active + 3 replacements
                  </div>
                </div>
              </motion.div>

              {/* Floating USDT Settlement chip (bottom-right) */}
              <motion.div
                aria-hidden="true"
                style={{ transform: 'translateZ(44px)' }}
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 5.8, delay: 0.4, repeat: Infinity, ease: 'easeInOut' }}
                className="hidden lg:flex absolute -bottom-2 -right-10 z-20 items-center gap-3 px-4 py-3 rounded-2xl bg-[#070B14] text-white shadow-[0_24px_50px_-14px_rgba(38,161,123,0.42)] border border-white/10"
              >
                <div className="w-9 h-9 rounded-xl bg-[#26A17B]/25 text-emerald-300 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-[13px] font-bold text-white tabular-nums leading-tight">
                    TRC20 &amp; BEP20
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Deposit, withdraw &amp; ledger
                  </div>
                </div>
              </motion.div>

              {/* Main Frosted Glass Interactive Studio Window */}
              <div className="byox-hero-sheen relative bg-white/95 backdrop-blur-2xl rounded-[22px] sm:rounded-[28px] shadow-[0_32px_80px_-28px_rgba(7,11,20,0.3)] sm:shadow-[0_44px_100px_-28px_rgba(7,11,20,0.34)] border border-slate-200/80 overflow-hidden">
                {/* Minimal chrome strip */}
                <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[#F8FAFF]/95 border-b border-slate-100 flex items-center justify-between gap-2 sm:gap-3">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-slate-200" />
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-slate-200" />
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-slate-200" />
                  </div>
                  <span className="hidden sm:inline font-mono text-[11px] text-slate-400 truncate">
                    byox.app / {heroDesk.replace('_', '-')}
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-semibold text-[#0052FF] whitespace-nowrap">
                    BYOX Workspace
                  </span>
                </div>

                  <div className="grid grid-cols-12 min-h-[290px] sm:min-h-[372px]">
                    {/* Interactive Mini Sidebar — synced to real 4 desks + wallet */}
                    <div className="col-span-4 bg-[#F8FAFF] border-r border-slate-100 p-4 hidden sm:flex flex-col justify-between">
                      <div>
                        <div className="mb-5 px-1">
                          <ByoxLogo compact />
                        </div>
                        <div className="space-y-1 text-xs font-medium">
                          {(
                            [
                              { id: 'agency', icon: ShoppingCart, label: 'Agency accounts' },
                              { id: 'fb_accounts', icon: UserCheck, label: 'FB accounts' },
                              { id: 'fb_pages', icon: Flag, label: 'FB pages' },
                              { id: 'bms', icon: Building2, label: 'Business Managers' },
                            ] as const
                          ).map((row) => {
                            const active = heroDesk === row.id;
                            return (
                              <button
                                key={row.id}
                                type="button"
                                onClick={() => setHeroDesk(row.id)}
                                className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                                  active
                                    ? 'text-white font-semibold'
                                    : 'text-slate-600 hover:bg-slate-200/50 hover:text-[#070B14]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="heroPreviewDeskIndicator"
                                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                                    className="absolute inset-0 rounded-xl bg-[#0052FF] shadow-sm"
                                  />
                                )}
                                <row.icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                                <span className="relative z-10 truncate">{row.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-200/70 px-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Wallet className="w-3.5 h-3.5 text-[#26A17B]" />
                          USDT Wallet
                        </span>
                        <span className="font-semibold text-[#070B14]">TRC / BEP</span>
                      </div>
                    </div>

                    {/* Interactive Desk Content Panel */}
                    <div className="col-span-12 sm:col-span-8 p-4 sm:p-6 bg-white flex flex-col justify-between">
                      {/* Mobile switcher */}
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 mb-4 sm:hidden">
                        {(
                          [
                            { id: 'agency', label: 'Agency' },
                            { id: 'fb_accounts', label: 'Profile' },
                            { id: 'fb_pages', label: 'Page' },
                            { id: 'bms', label: 'BM' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setHeroDesk(tab.id)}
                            className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              heroDesk === tab.id
                                ? 'bg-white text-[#070B14] shadow-xs'
                                : 'text-slate-500'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <AnimatePresence mode="wait">
                        {(() => {
                          const deskMap = {
                            agency: {
                              heading: 'Meta Agency Ad Accounts',
                              sub: 'High-trust accounts built for aggressive scaling · 1 + 3 repl.',
                              statA: '$20',
                              statALabel: '1 + 3 repl.',
                              statB: '10–20m',
                              statBLabel: 'BM share',
                              statC: '3 IDs',
                              statCLabel: 'Per line',
                              pkgs: CATALOG_PACKAGES.filter((p) => p.id === 'meta-blackhat-agency'),
                            },
                            fb_accounts: {
                              heading: 'FB Accounts with Mail',
                              sub: 'Verified Facebook profiles delivered with original email access.',
                              statA: '$10',
                              statALabel: 'Per profile',
                              statB: 'With mail',
                              statBLabel: 'Full access',
                              statC: '< 15m',
                              statCLabel: 'Dispatch',
                              pkgs: CATALOG_PACKAGES.filter((p) => p.id === 'fb-account-mail'),
                            },
                            fb_pages: {
                              heading: 'Ready-to-Launch FB Pages',
                              sub: 'Clean policy status pages transferred to your profile or BM.',
                              statA: '$5',
                              statALabel: 'Per page',
                              statB: 'Clean',
                              statBLabel: 'Zero strikes',
                              statC: '< 15m',
                              statCLabel: 'Transfer',
                              pkgs: CATALOG_PACKAGES.filter((p) => p.id === 'fb-page-ready'),
                            },
                            bms: {
                              heading: 'Business Managers (BM)',
                              sub: 'Pick Standard, 250 Limit, or Verified 2K daily cap tiers.',
                              statA: '$5–$50',
                              statALabel: '3 BM tiers',
                              statB: '$2,000',
                              statBLabel: 'Top daily cap',
                              statC: 'Email',
                              statCLabel: 'Direct invite',
                              pkgs: CATALOG_PACKAGES.filter((p) =>
                                ['meta-bm-standard', 'meta-bm-250-limit', 'meta-bm-2k-verified'].includes(p.id)
                              ),
                            },
                          }[heroDesk];

                          return (
                            <motion.div
                              key={heroDesk}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -8 }}
                              transition={{ duration: 0.24, ease: EASE_OUT }}
                              className="flex flex-col h-full justify-between"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-3 mb-4">
                                  <div className="min-w-0">
                                    <h2 className="font-display font-bold text-base sm:text-lg text-[#070B14] leading-snug">
                                      {deskMap.heading}
                                    </h2>
                                    <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
                                      {deskMap.sub}
                                    </p>
                                  </div>
                                  <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                                    In stock
                                  </span>
                                </div>

                                {/* Dynamic Desk Metrics */}
                                <div className="grid grid-cols-3 gap-2 mb-4">
                                  <div className="rounded-xl bg-[#F4F7FC] p-2.5">
                                    <div className="font-display font-bold text-xs sm:text-sm text-[#070B14] tabular-nums">
                                      {deskMap.statA}
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                                      {deskMap.statALabel}
                                    </div>
                                  </div>
                                  <div className="rounded-xl bg-[#F4F7FC] p-2.5">
                                    <div className="font-display font-bold text-xs sm:text-sm text-[#0052FF] tabular-nums">
                                      {deskMap.statB}
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                                      {deskMap.statBLabel}
                                    </div>
                                  </div>
                                  <div className="rounded-xl bg-[#F4F7FC] p-2.5">
                                    <div className="font-display font-bold text-xs sm:text-sm text-emerald-700 tabular-nums">
                                      {deskMap.statC}
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                                      {deskMap.statCLabel}
                                    </div>
                                  </div>
                                </div>

                                {/* Real Orderable Package Rows */}
                                <div className="space-y-2">
                                  {deskMap.pkgs.map((pkg) => (
                                    <motion.div
                                      key={pkg.id}
                                      whileHover={{ x: 3 }}
                                      transition={{ duration: 0.16 }}
                                      className="flex items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-100 hover:border-[#0052FF]/40 hover:bg-[#F8FAFF] transition-colors"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-xl bg-[#EEF4FF] flex items-center justify-center shrink-0">
                                          <PlatformIcon platform={pkg.platform} className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-xs sm:text-[13px] font-semibold text-[#070B14] truncate">
                                            {pkg.title}
                                          </div>
                                          <div className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                                            {pkg.replacements > 0
                                              ? `1 active + ${pkg.replacements} repl.`
                                              : pkg.spendTier}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2.5 shrink-0">
                                        <span className="font-mono font-bold text-xs sm:text-sm text-[#070B14] tabular-nums">
                                          {formatUsd(pkg.priceUsd).replace('.00', '')}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => onSelectPackage(pkg)}
                                          className="px-3 py-1.5 rounded-lg bg-[#070B14] text-white text-[11px] font-semibold hover:bg-[#0052FF] transition-colors whitespace-nowrap cursor-pointer"
                                        >
                                          Order
                                        </button>
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>
                              </div>

                              <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                                <span>Dedicated form · Separate tracking</span>
                                <button
                                  type="button"
                                  onClick={() => (userProfile ? onGoToDashboard('overview') : onOpenAuth('signup'))}
                                  className="font-semibold text-[#0052FF] hover:underline cursor-pointer"
                                >
                                  Open desk →
                                </button>
                              </div>
                            </motion.div>
                          );
                        })()}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

          {/* 4-Pillar Capability Strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.34, ease: EASE_OUT }}
            className="mt-8 sm:mt-14 lg:mt-16 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 bg-white/92 backdrop-blur-xl rounded-2xl p-4 sm:p-6 lg:px-9 border border-slate-200/80 shadow-[0_22px_54px_-32px_rgba(7,11,20,0.22)]"
          >
            {[
              {
                icon: ShieldCheck,
                title: '3-Replacement Shield',
                sub: '4 accounts per $20 agency line',
              },
              {
                icon: Layers,
                title: '4 Separate Desks',
                sub: 'Zero mixed orders or forms',
              },
              {
                icon: Zap,
                title: 'USDT TRC20 & BEP20',
                sub: 'Deposit, withdraw & ledger',
              },
              {
                icon: Headphones,
                title: 'Hands-On Desk',
                sub: 'Direct support for BM invites',
              },
            ].map((item, i) => (
              <motion.div
                key={item.title}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.18, delay: i * 0.01 }}
                className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F4F7FC] flex items-center justify-center shrink-0">
                  <item.icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#0052FF]" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-[13px] sm:text-sm text-[#070B14] leading-snug">
                    {item.title}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 leading-snug mt-0.5">
                    {item.sub}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* === Smooth Infinite Ticker Marquee === */}
      <div className="border-y border-slate-100 bg-[#F8FAFF] py-4 overflow-hidden">
        <div className="animate-byox-marquee flex items-center gap-10 whitespace-nowrap">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <div key={`${item}-${i}`} className="flex items-center gap-10">
              <span className="font-display font-semibold text-sm text-slate-600 tracking-wide">
                {item}
              </span>
              <span className="text-[#0052FF]/40 font-mono text-xs">/</span>
            </div>
          ))}
        </div>
      </div>

      {/* === Asymmetric Bento Feature Showcase ("Why BYOX?") === */}
      <section id="why" className="py-14 sm:py-24 bg-white">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-end mb-9 sm:mb-14"
          >
            <div className="lg:col-span-6">
              <div className="text-xs font-bold tracking-[0.14em] text-[#0052FF] mb-2.5 sm:mb-3">
                — Why BYOX?
              </div>
              <h2
                className="font-display font-extrabold tracking-[-0.025em] text-[#070B14] leading-[1.06]"
                style={{ fontSize: 'clamp(1.9rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
              >
                Your Growth,{' '}
                <span className="text-[#0052FF]">Our Infrastructure</span>
              </h2>
            </div>
            <div className="lg:col-span-6 lg:pl-10">
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-[540px]">
                Built for serious media buyers, D2C brands, and agencies. Every user gets a self-service issuance panel, wallet ledger, multi-BM management, and complete activity visibility.
              </p>
            </div>
          </motion.div>

          {/* Asymmetric Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
            {/* Large Interactive Replacement Card */}
            <motion.div
              onMouseMove={handleCardSpotlight}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              whileHover={{ y: -3 }}
              className="byox-spotlight lg:col-span-7 rounded-3xl bg-[#F8FAFF] border border-slate-200/80 p-5 sm:p-8 flex flex-col justify-between sm:min-h-[300px] transition-shadow hover:shadow-[0_24px_60px_-28px_rgba(0,82,255,0.18)]"
            >
              <div>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#0052FF] text-white flex items-center justify-center mb-4 sm:mb-5">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-xl sm:text-2xl text-[#070B14] mb-2">
                  1 Account + 3 Replacements Included
                </h3>
                <p className="text-sm text-slate-600 max-w-[520px] leading-relaxed">
                  Never lose momentum running Trading, Forex, Stock market, Games, or Health campaigns. Trigger a fast replacement inside your dashboard and track all 3 credits live.
                </p>
              </div>

              {/* Interactive live mini demo */}
              <div className="mt-5 sm:mt-7 p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3">
                  <PlatformIcon platform="Meta" className="w-7 h-7 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-[#070B14] truncate">
                      {demoReplaced ? 'ACT-BH-904218 (Replaced)' : 'ACT-BH-482105'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {demoReplaced ? 'Active · 2 replacements left' : 'Flagged · 3 replacements left'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setDemoReplaced((v) => !v)}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-[#070B14] hover:bg-[#0052FF] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {demoReplaced ? 'Reset Demo' : 'Test Replacement'}
                </button>
              </div>
            </motion.div>

            {/* Right Stack Card 1 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT }}
              className="lg:col-span-5 rounded-3xl bg-[#070B14] text-white p-5 sm:p-8 flex flex-col justify-between sm:min-h-[300px] relative overflow-hidden"
            >
              <img
                src={DARK_WAVE_ART}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div className="relative z-10">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/10 backdrop-blur text-white flex items-center justify-center mb-4 sm:mb-5">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-xl sm:text-2xl mb-2">
                  Up to 3 Business Manager IDs
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Share every issued agency account across your primary BM and two backup portfolios for instant team redundancy.
                </p>
              </div>
              <div className="relative z-10 mt-5 sm:mt-6 grid grid-cols-3 gap-1.5 sm:gap-2 font-medium text-[10.5px] sm:text-[11px]">
                <div className="rounded-xl bg-white/10 backdrop-blur border border-white/15 px-1.5 py-2.5 text-center">
                  BM 1 · Main
                </div>
                <div className="rounded-xl bg-white/10 backdrop-blur border border-white/15 px-1.5 py-2.5 text-center">
                  BM 2 · Backup
                </div>
                <div className="rounded-xl bg-white/10 backdrop-blur border border-white/15 px-1.5 py-2.5 text-center">
                  BM 3 · Team
                </div>
              </div>
            </motion.div>

            {/* Bottom 3-step editorial row */}
            {[
              {
                num: '01.',
                title: 'Sign up with Email or Google',
                desc: 'Create your private BYOX workspace and authenticate securely in seconds.',
              },
              {
                num: '02.',
                title: 'Fund wallet & configure accounts',
                desc: 'Deposit USDT on TRC20 or BEP20, submit your TxID for verification, then choose your niche and BM IDs.',
              },
              {
                num: '03.',
                title: 'Manage users & track every action',
                desc: 'Every login, wallet entry, account order, and admin approval lands in your exportable audit log.',
              },
            ].map((step, i) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: i * 0.08, ease: EASE_OUT }}
                className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 hover:border-[#0052FF]/40 transition-colors"
              >
                <div className="font-mono text-sm font-bold text-[#0052FF] mb-2 sm:mb-3">{step.num}</div>
                <h4 className="font-display font-bold text-base sm:text-lg text-[#070B14] mb-1.5">
                  {step.title}
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* === 15-Minute Agency Access Dark Spotlight Card === */}
      <section className="py-8 sm:py-16 bg-white">
        <div className="max-w-[1260px] mx-auto px-3.5 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
            className="relative overflow-hidden rounded-[24px] sm:rounded-[34px] bg-[#070B14] border border-[#0052FF]/25 px-5 py-8 sm:px-12 sm:py-14 lg:px-14 lg:py-16 shadow-[0_28px_72px_-28px_rgba(0,82,255,0.32)]"
          >
            {/* Brand ambient top-right royal blue glow + subtle emerald depth */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-16 w-[300px] sm:w-[460px] h-[260px] sm:h-[380px] rounded-full bg-[#0052FF]/38 blur-[95px] sm:blur-[115px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 right-1/3 w-[220px] sm:w-[300px] h-[180px] sm:h-[220px] rounded-full bg-[#26A17B]/14 blur-[80px] sm:blur-[95px]"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
              {/* Left Copy & Action Column */}
              <div className="lg:col-span-6 text-left">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.08em] sm:tracking-[0.09em] uppercase text-white/90 mb-5 sm:mb-7">
                  <span className="h-2 w-2 rounded-full bg-[#26A17B] shrink-0" />
                  <span>Meta Agency Ad Accounts &middot; 24/7</span>
                </div>

                <h2 className="font-display font-bold text-[32px] sm:text-[50px] lg:text-[56px] leading-[1.05] tracking-[-0.03em] text-white">
                  Agency ad
                  <br />
                  account access
                  <br />
                  in{' '}
                  <span className="bg-gradient-to-r from-[#3B82F6] to-[#60A5FA] bg-clip-text text-transparent">
                    15 minutes.
                  </span>
                </h2>

                <p className="mt-4 sm:mt-6 max-w-[460px] text-[14px] sm:text-[16.5px] leading-[1.6] text-slate-300/80">
                  Get a USD Meta agency ad account shared straight to your Business Manager. Account
                  disabled? Get a replacement from your pool. Need more budget? Top up with USDT
                  anytime.
                </p>

                <div className="mt-6 sm:mt-9 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-4 sm:gap-6">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      const agencyPkg =
                        CATALOG_PACKAGES.find((p) => p.id === 'meta-blackhat-agency') ||
                        CATALOG_PACKAGES[0];
                      onSelectPackage(agencyPkg);
                    }}
                    className="byox-btn-shine group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#0052FF] to-[#1B6BFF] hover:from-[#1460FF] hover:to-[#2B78FF] px-6 sm:px-7 py-3.5 text-[14.5px] sm:text-[15px] font-semibold text-white shadow-[0_14px_36px_-10px_rgba(0,82,255,0.68)] transition-all cursor-pointer"
                  >
                    Get agency account
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </motion.button>

                  <a
                    href="#why"
                    className="group inline-flex items-center justify-center sm:justify-start gap-1.5 text-[14.5px] sm:text-[15px] font-semibold text-white/95 underline underline-offset-8 decoration-white/30 hover:decoration-[#60A5FA] hover:text-white transition-colors"
                  >
                    How it works
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </a>
                </div>

                <p className="mt-5 sm:mt-7 text-[12px] sm:text-[13px] text-slate-400 text-center sm:text-left">
                  Packages from $20 USDT &middot; Pay via TRC20 or BEP20
                </p>
              </div>

              {/* Right 2x2 Feature Card Grid */}
              <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-5">
                {[
                  {
                    featured: true,
                    icon: Timer,
                    metric: '15 min',
                    title: 'Ad account access',
                    desc: 'Account shared to your BM within 15 minutes of payment.',
                  },
                  {
                    featured: false,
                    icon: RefreshCw,
                    metric: 'Fast',
                    title: 'Replacement',
                    desc: 'Account disabled? Request a new one — 3 replacements included.',
                  },
                  {
                    featured: false,
                    icon: Zap,
                    metric: 'Instant',
                    title: 'Top-up',
                    desc: 'Add USDT to your wallet and fund new orders right away.',
                  },
                  {
                    featured: false,
                    icon: Clock,
                    metric: '24/7',
                    title: 'Always on',
                    desc: 'Access, replacement and USDT wallet requests run day and night.',
                  },
                ].map((card, idx) => {
                  const CardIcon = card.icon;
                  return (
                    <motion.div
                      key={card.title}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.45, delay: 0.08 + idx * 0.07, ease: EASE_OUT }}
                      whileHover={{ y: -4 }}
                      className={
                        card.featured
                          ? 'rounded-[18px] sm:rounded-[22px] bg-gradient-to-br from-[#0052FF] to-[#003ECC] p-4 sm:p-7 text-white shadow-[0_18px_40px_-14px_rgba(0,82,255,0.6)] transition-shadow hover:shadow-[0_24px_48px_-14px_rgba(0,82,255,0.78)]'
                          : 'rounded-[18px] sm:rounded-[22px] border border-white/[0.1] bg-white/[0.04] backdrop-blur-md p-4 sm:p-7 text-white transition-colors hover:border-[#3B82F6]/35 hover:bg-white/[0.065]'
                      }
                    >
                      <div
                        className={
                          card.featured
                            ? 'w-9 h-9 sm:w-11 sm:h-11 rounded-[10px] sm:rounded-[12px] bg-white/18 border border-white/25 flex items-center justify-center mb-4 sm:mb-6'
                            : 'w-9 h-9 sm:w-11 sm:h-11 rounded-[10px] sm:rounded-[12px] bg-[#0052FF]/15 border border-[#3B82F6]/25 flex items-center justify-center mb-4 sm:mb-6 text-[#60A5FA]'
                        }
                      >
                        <CardIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <div className="font-display font-bold text-[22px] sm:text-[32px] leading-none tracking-[-0.025em]">
                        {card.metric}
                      </div>
                      <div className="mt-1.5 sm:mt-2.5 text-[13px] sm:text-[14.5px] font-bold text-white leading-snug">
                        {card.title}
                      </div>
                      <p
                        className={
                          card.featured
                            ? 'mt-1.5 sm:mt-2 text-[11.5px] sm:text-[13.5px] leading-[1.45] sm:leading-[1.55] text-white/90'
                            : 'mt-1.5 sm:mt-2 text-[11.5px] sm:text-[13.5px] leading-[1.45] sm:leading-[1.55] text-slate-300/70'
                        }
                      >
                        {card.desc}
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* === Animated Sliding Services Showcase === */}
      <section
        id="accounts"
        onMouseEnter={() => setSliderPaused(true)}
        onMouseLeave={() => setSliderPaused(false)}
        onTouchStart={() => setSliderPaused(true)}
        className="relative py-16 sm:py-24 bg-[#F8FAFF] border-t border-slate-100 overflow-hidden"
      >
        {/* Soft ambient depth behind the carousel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 w-[520px] h-[280px] rounded-full bg-[#0052FF]/8 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 w-[460px] h-[260px] rounded-full bg-[#FF5B22]/8 blur-[120px]"
        />

        <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 mb-7 sm:mb-9">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
            >
              <div className="text-xs font-semibold text-[#0052FF] mb-2">
                BYOX Services Catalog
              </div>
              <h2
                className="font-display font-extrabold tracking-[-0.03em] text-[#070B14] mb-2 leading-[1.06]"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)', textWrap: 'balance' }}
              >
                Agency Accounts, FB Assets &amp; BMs
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-[560px]">
                Swipe or browse all verified Meta services — settled seamlessly in USDT with fast setup inside your dashboard.
              </p>
            </motion.div>

            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
              {/* Filter Tabs */}
              <div className="w-full lg:w-auto overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl shadow-xs whitespace-nowrap">
                  {(
                    [
                      { id: 'All', label: 'All Services' },
                      { id: 'Agency Accounts', label: 'Agency Accounts' },
                      { id: 'FB Assets', label: 'FB Assets' },
                      { id: 'Business Managers', label: 'Business Managers' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setServiceFilter(tab.id)}
                      className={`relative px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        serviceFilter === tab.id
                          ? 'text-white'
                          : 'text-slate-600 hover:text-[#070B14]'
                      }`}
                    >
                      {serviceFilter === tab.id && (
                        <motion.span
                          layoutId="catalogFilterBg"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 bg-[#070B14] rounded-lg"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Prev / Next Carousel Buttons */}
              {filteredPackages.length > 1 && (
                <div className="hidden sm:flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="Previous service"
                    onClick={() => scrollSliderTo(serviceSlideIdx - 1, filteredPackages.length)}
                    className="w-10 h-10 rounded-full bg-white border border-slate-200 hover:border-[#0052FF] hover:text-[#0052FF] text-[#070B14] flex items-center justify-center shadow-xs transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next service"
                    onClick={() => scrollSliderTo(serviceSlideIdx + 1, filteredPackages.length)}
                    className="w-10 h-10 rounded-full bg-[#070B14] hover:bg-[#0052FF] text-white flex items-center justify-center shadow-xs transition-all cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Supported High-Demand Niches Strip (clean unboxed text) */}
          <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1.5 mb-6 sm:mb-8 text-xs font-medium text-slate-500">
            <span className="font-semibold text-[#070B14]">Supported niches:</span>
            {['Trading', 'Stock market', 'Forex', 'Games', 'Health'].map((n, idx) => (
              <React.Fragment key={n}>
                {idx > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
                <span className="text-slate-700 font-medium">{n}</span>
              </React.Fragment>
            ))}
          </div>

          {/* Smooth Horizontal Snap-Sliding Carousel */}
          <div
            ref={sliderRef}
            className="flex items-stretch gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-4 pt-2 -mx-4 px-4 sm:mx-0 sm:px-0"
          >
            {filteredPackages.map((pkg, idx) => (
              <motion.div
                key={pkg.id}
                onMouseMove={handleCardSpotlight}
                initial={{ opacity: 0, y: 22, scale: 0.97 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: Math.min(idx * 0.05, 0.25), ease: EASE_OUT }}
                whileHover={{ y: -7 }}
                className={`byox-spotlight snap-start shrink-0 w-[84vw] max-w-[360px] sm:max-w-none sm:w-[375px] lg:w-[395px] relative flex flex-col rounded-3xl p-5 sm:p-7 transition-shadow overflow-hidden ${
                  pkg.recommended
                    ? 'byox-hero-sheen bg-[#070B14] text-white border-2 border-[#0052FF] shadow-[0_32px_80px_-24px_rgba(0,82,255,0.5)]'
                    : 'bg-white text-[#070B14] border border-slate-200/80 hover:border-[#0052FF]/45 hover:shadow-[0_28px_64px_-26px_rgba(7,11,20,0.2)]'
                }`}
              >
                {pkg.recommended && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#0052FF]/35 blur-3xl"
                  />
                )}
                <div className="relative z-10 flex items-start justify-between gap-4 mb-5">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      pkg.recommended ? 'bg-white/10 border border-white/15' : 'bg-[#F4F7FC]'
                    }`}
                  >
                    <PlatformIcon platform={pkg.platform} className="w-7 h-7" />
                  </div>
                  <div className="text-right text-xs">
                    <div
                      className={`font-semibold ${
                        pkg.recommended ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                      }`}
                    >
                      {pkg.badge || pkg.platform}
                    </div>
                    <div className={pkg.recommended ? 'text-slate-400' : 'text-slate-500'}>
                      {pkg.deliveryTime} setup
                    </div>
                  </div>
                </div>

                <h3
                  className={`relative z-10 font-display font-bold text-xl mb-1.5 leading-snug ${
                    pkg.recommended ? 'text-white' : 'text-[#070B14]'
                  }`}
                >
                  {pkg.title}
                </h3>
                <p
                  className={`relative z-10 text-sm mb-5 leading-relaxed ${
                    pkg.recommended ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {pkg.shortDesc}
                </p>

                <div
                  className={`relative z-10 flex items-baseline gap-2.5 pb-5 mb-5 border-b ${
                    pkg.recommended ? 'border-white/15' : 'border-slate-100'
                  }`}
                >
                  <span className="font-display font-extrabold text-3xl sm:text-[34px] tabular-nums leading-none">
                    {formatUsd(pkg.priceUsd).replace('.00', '')}
                  </span>
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      pkg.recommended ? 'text-emerald-300' : 'text-slate-500'
                    }`}
                  >
                    USDT ·{' '}
                    {pkg.replacements > 0
                      ? `1 active + ${pkg.replacements} repl.`
                      : pkg.spendTier}
                  </span>
                </div>

                <ul className="relative z-10 space-y-2.5 mb-7 flex-1">
                  {pkg.features.map((feat) => (
                    <li
                      key={feat}
                      className={`flex items-start gap-2.5 text-sm ${
                        pkg.recommended ? 'text-slate-200' : 'text-slate-700'
                      }`}
                    >
                      <Check
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          pkg.recommended ? 'text-emerald-400' : 'text-[#0052FF]'
                        }`}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onSelectPackage(pkg)}
                  className={`relative z-10 byox-btn-shine w-full py-3.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    pkg.recommended
                      ? 'bg-[#FF5B22] text-white hover:bg-[#E64D17]'
                      : 'bg-[#070B14] text-white hover:bg-[#0052FF]'
                  }`}
                >
                  {pkg.category === 'Agency Accounts' ? 'Issue Account' : 'Order Service'}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </motion.div>
            ))}
          </div>

          {/* Interactive Slide Progress Dots + Mobile Arrows */}
          {filteredPackages.length > 1 && (
            <div className="mt-5 sm:mt-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2">
                {filteredPackages.map((pkg, idx) => {
                  const active = idx === serviceSlideIdx;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      aria-label={`Slide to ${pkg.title}`}
                      onClick={() => scrollSliderTo(idx, filteredPackages.length)}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        active
                          ? 'w-7 sm:w-8 bg-[#0052FF]'
                          : 'w-2 bg-slate-300 hover:bg-slate-400'
                      }`}
                    />
                  );
                })}
              </div>
              <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500">
                <span className="tabular-nums">
                  {serviceSlideIdx + 1} / {filteredPackages.length}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-300">·</span>
                <span className="hidden sm:inline">{sliderPaused ? 'Paused' : 'Auto-sliding'}</span>
                <div className="flex sm:hidden items-center gap-1.5 ml-1">
                  <button
                    type="button"
                    aria-label="Previous service"
                    onClick={() => scrollSliderTo(serviceSlideIdx - 1, filteredPackages.length)}
                    className="w-8 h-8 rounded-full bg-white border border-slate-200 text-[#070B14] flex items-center justify-center active:scale-95 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next service"
                    onClick={() => scrollSliderTo(serviceSlideIdx + 1, filteredPackages.length)}
                    className="w-8 h-8 rounded-full bg-[#070B14] text-white flex items-center justify-center active:scale-95 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* === FAQ + Support Split === */}
      <section id="support" className="py-14 sm:py-24 bg-white">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-14">
          <div className="lg:col-span-6">
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] mb-5 sm:mb-6">
              Frequently asked questions
            </h2>
            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {FAQS.map((item, idx) => {
                const active = openFaq === idx;
                return (
                  <div key={item.q} className="py-4">
                    <button
                      onClick={() => setOpenFaq(active ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-display font-semibold text-base text-[#070B14]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                          active ? 'rotate-180 text-[#0052FF]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {active && (
                        <motion.p
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22 }}
                          className="text-sm text-slate-600 leading-relaxed pt-3 overflow-hidden"
                        >
                          {item.a}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="flex items-center gap-2.5 text-[#0052FF] text-xs font-bold tracking-[0.12em] mb-2">
              <MessageSquare className="w-4 h-4" />
              DIRECT AGENCY DESK
            </div>
            <h3 className="font-display font-extrabold text-3xl text-[#070B14] mb-3">
              Need bulk accounts?
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Message our onboarding desk for volume pricing, custom BM setups, or priority support.
            </p>

            {contactSent ? (
              <div className="rounded-2xl bg-[#EEF4FF] border border-[#0052FF]/20 p-8 text-center">
                <div className="w-12 h-12 rounded-full bg-[#0052FF] text-white flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <h4 className="font-display font-bold text-lg mb-1">Inquiry received</h4>
                <p className="text-sm text-slate-600 mb-4">
                  Our team will reach out shortly. Sign in to track live tickets inside BYOX.
                </p>
                <button
                  onClick={() => setContactSent(false)}
                  className="text-sm font-semibold text-[#0052FF] hover:underline cursor-pointer"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleContactSubmit}
                className="bg-[#F8FAFF] border border-slate-200 rounded-2xl p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@agency.com"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Requirements
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Platform, expected monthly spend, and number of ad accounts..."
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15 resize-none"
                  />
                </div>
                <button
                  type="submit"
                  className="byox-btn-shine w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 sm:py-3 rounded-xl bg-[#070B14] text-white text-sm font-semibold hover:bg-[#0052FF] transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Agency-Grade Dark Footer */}
      <footer className="relative overflow-hidden bg-[#0A0E17] text-white border-t border-white/10">
        {/* Subtle Ambient Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[360px] rounded-full bg-[#0052FF]/18 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -right-32 w-[460px] h-[320px] rounded-full bg-[#26A17B]/10 blur-[110px]"
        />

        <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10">
          {/* Top Agency CTA Band */}
          <div className="py-12 sm:py-16 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
            <div className="max-w-[620px]">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] uppercase text-[#60A5FA] mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#26A17B]" />
                Direct Meta Agency Infrastructure
              </div>
              <h2
                className="font-display font-extrabold tracking-tight leading-[1.08] text-white"
                style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.65rem)', textWrap: 'balance' }}
              >
                Ready to scale with verified Meta agency accounts?
              </h2>
              <p className="text-sm sm:text-base text-slate-400 mt-3 leading-relaxed">
                Launch with $20 Meta Black Hat Agency lines (1 + 3 replacements), FB assets, and verified BMs — settled exclusively via USDT TRC20 &amp; BEP20.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                onClick={() => (userProfile ? onGoToDashboard() : onOpenAuth('signup'))}
                className="byox-btn-shine inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#0052FF] hover:bg-[#1B6BFF] text-white text-sm font-semibold transition-all shadow-[0_14px_30px_-10px_rgba(0,82,255,0.55)] cursor-pointer whitespace-nowrap"
              >
                {userProfile ? 'Open Dashboard' : 'Create Free Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#accounts"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Browse Packages
              </a>
            </div>
          </div>

          {/* Main 12-Column Agency Directory */}
          <div className="py-12 sm:py-16 grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-10 sm:gap-y-12">
            {/* Brand Column */}
            <div className="col-span-2 lg:col-span-4 lg:pr-8">
              <a
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center mb-6"
              >
                <ByoxLogo dark showSubtext />
              </a>

              <p className="text-sm text-slate-400 leading-relaxed max-w-[340px]">
                BYOX is an agency ad account marketplace built for performance media buyers, affiliates, and growth teams running Trading, Stock market, Forex, Games, and Health campaigns.
              </p>

              <div className="mt-6 space-y-2.5 text-xs text-slate-300">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>1 active account + 3 replacements on agency lines</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#26A17B] shrink-0" />
                  <span>10–30 min standard fulfillment · 24/7 desk</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-[#FF7A45] shrink-0" />
                  <span>Role-secured dashboard &amp; live audit history</span>
                </div>
              </div>
            </div>

            {/* Services Column */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white mb-4">
                Services
              </h3>
              <ul className="space-y-2.5">
                {CATALOG_PACKAGES.map((pkg) => (
                  <li key={pkg.id}>
                    <button
                      onClick={() => onSelectPackage(pkg)}
                      className="text-left text-xs sm:text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {pkg.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Marketplace Column */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white mb-4">
                Platform
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-400">
                <li>
                  <a href="#accounts" className="hover:text-white transition-colors inline-block">
                    Buy Accounts
                  </a>
                </li>
                <li>
                  <a href="#why" className="hover:text-white transition-colors inline-block">
                    Why BYOX
                  </a>
                </li>
                <li>
                  <a href="#support" className="hover:text-white transition-colors inline-block">
                    FAQ &amp; Help
                  </a>
                </li>
                <li>
                  <a href="#support" className="hover:text-white transition-colors inline-block">
                    Bulk Inquiries
                  </a>
                </li>
                <li>
                  <button
                    onClick={() => (userProfile ? onGoToDashboard() : onOpenAuth('login'))}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    {userProfile ? 'Client Dashboard' : 'Member Sign In'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Agency Policies & Desk Column */}
            <div className="col-span-2 lg:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white mb-4">
                Policies &amp; Desk
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-400">
                <li>
                  <button
                    onClick={() => setActivePolicy('replacement')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Replacement Policy (1 + 3)
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setActivePolicy('refund')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    USDT Deposit &amp; Refund Policy
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setActivePolicy('terms')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setActivePolicy('privacy')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Privacy Policy
                  </button>
                </li>
              </ul>

              <div className="mt-6 pt-5 border-t border-white/10">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-2">
                  Gateway Terms
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-300 tabular-nums">
                  <span>Fee: {USDT_FEE_PERCENT}%</span>
                  <span className="text-white/20">•</span>
                  <span>Min: ${USDT_MIN_DEPOSIT_USD}</span>
                  <span className="text-white/20">•</span>
                  <span className="text-[#26A17B]">USDT Only</span>
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Brand Watermark & Legal Bottom Bar */}
          <div className="border-t border-white/10 pt-8 pb-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="text-center sm:text-left">
              © {new Date().getFullYear()} <span className="text-slate-300 font-semibold">BYOX</span> — Be Your Own Brand. All rights reserved.
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <span className="text-slate-400">USDT TRC20 &amp; BEP20 Settlement</span>
              <span className="hidden sm:inline text-white/15">|</span>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors font-semibold cursor-pointer"
              >
                Back to top
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Oversized Architectural Watermark */}
          <div
            aria-hidden="true"
            className="select-none pointer-events-none overflow-hidden -mb-2 sm:-mb-7 lg:-mb-10 pt-2 pb-[env(safe-area-inset-bottom)] text-center"
          >
            <div
              className="font-display font-extrabold tracking-[0.14em] leading-[0.82] text-transparent bg-clip-text bg-gradient-to-b from-white/[0.08] to-white/[0.01]"
              style={{ fontSize: 'clamp(3.4rem, 16vw, 13.5rem)' }}
            >
              BYOX
            </div>
          </div>
        </div>
      </footer>

      {/* Footer Policy Modal */}
      <AnimatePresence>
        {activePolicy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setActivePolicy(null)}
            className="fixed inset-0 z-50 bg-[#070B14]/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[540px] max-h-[88dvh] overflow-y-auto bg-white text-[#070B14] rounded-t-[24px] sm:rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            >
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0052FF] mb-1">
                    BYOX Agency Policy
                  </div>
                  <h3 className="font-display font-extrabold text-2xl text-[#070B14]">
                    {POLICY_DOCS[activePolicy].title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {POLICY_DOCS[activePolicy].subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePolicy(null)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer shrink-0"
                  aria-label="Close policy"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ul className="space-y-3 mb-6">
                {POLICY_DOCS[activePolicy].points.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
                  >
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-[#EEF4FF] text-[#0052FF] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <a
                  href="#support"
                  onClick={() => setActivePolicy(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:border-[#070B14] transition-colors"
                >
                  Contact Support
                </a>
                <button
                  type="button"
                  onClick={() => setActivePolicy(null)}
                  className="px-5 py-2.5 rounded-xl bg-[#070B14] hover:bg-[#0052FF] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
