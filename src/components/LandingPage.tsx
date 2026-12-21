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
  'FB Page Ready · $10',
  'Standard BM · $10',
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
    a: 'We support Trading, Stock market, Forex, Games, Health, and more. You can also order FB Accounts with Mail ($10), FB Pages ($10), Standard BMs ($10), 250 Limit BMs ($20), and 2K Verified BMs ($50).',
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
      'FB Assets ($10) and Business Managers ($10–$50) include delivery-verification support if access fails upon handoff.',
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
    <div className="min-h-screen bg-white text-[#070B14] overflow-x-clip">
      {/* === Floating Rounded-Pill Agency Header === */}
      <header className="fixed top-0 left-0 right-0 z-40 px-2.5 sm:px-6 pt-2.5 sm:pt-4 pointer-events-none">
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
                          sub: '$10 · Clean ready status',
                          icon: Flag,
                        },
                        {
                          id: 'meta-bm-standard',
                          title: 'Business Managers (BM)',
                          sub: '$10 / $20 / $50 · 3 tiers',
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
                        sub: '$10 · Clean ready',
                        icon: Flag,
                      },
                      {
                        id: 'meta-bm-standard',
                        title: 'Business Manager',
                        sub: 'From $10 · 3 tiers',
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
        className="relative pt-[90px] pb-10 sm:pt-[136px] sm:pb-16 lg:pt-[152px] lg:pb-24 overflow-hidden bg-white"
      >
        {/* Premium animated architectural backdrop + orbital radar rings + light beams + aurora mesh */}
        <motion.div
          style={{ y: artY, scale: artScale }}
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          {/* Base luminous silk gradient canvas */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_65%_at_50%_0%,#EEF4FF_0%,#F8FAFF_42%,#FFFFFF_100%)]" />

          {/* Sculptural art softly blended into the canvas */}
          <img
            src={HERO_ART}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-35 lg:opacity-45 mix-blend-multiply"
          />

          {/* Balanced center radial veil keeping headline typography razor sharp */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_68%_56%_at_50%_26%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.62)_54%,rgba(255,255,255,0.28)_100%)]" />

          {/* Fine architectural hairline grid with soft spotlight mask */}
          <div className="byox-canvas-grid absolute inset-0 opacity-95" />

          {/* Slowly rotating precision orbital halo rings with glowing nodes */}
          <div className="animate-byox-orbit absolute left-1/2 top-[220px] sm:top-[250px] w-[420px] sm:w-[680px] h-[420px] sm:h-[680px] rounded-full border border-[#0052FF]/[0.09]">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#0052FF] shadow-[0_0_16px_4px_rgba(0,82,255,0.45)]" />
            <span className="absolute bottom-[14%] right-[8%] w-1.5 h-1.5 rounded-full bg-[#26A17B] shadow-[0_0_12px_3px_rgba(38,161,123,0.45)]" />
          </div>
          <div className="animate-byox-orbit-reverse absolute left-1/2 top-[220px] sm:top-[250px] w-[620px] sm:w-[980px] h-[620px] sm:h-[980px] rounded-full border border-dashed border-[#0052FF]/[0.07]">
            <span className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#FF5B22]/85 shadow-[0_0_14px_3px_rgba(255,91,34,0.4)]" />
          </div>
          <div className="hidden sm:block absolute left-1/2 top-[250px] -translate-x-1/2 -translate-y-1/2 w-[1240px] h-[1240px] rounded-full border border-slate-300/25" />

          {/* Soft diagonal light beams gliding across canvas */}
          <div className="animate-byox-beam absolute top-0 left-0 w-[44%] h-[160px] bg-gradient-to-r from-transparent via-[#0052FF]/[0.11] to-transparent blur-2xl" />
          <div className="animate-byox-beam-delayed absolute top-[18%] left-0 w-[38%] h-[130px] bg-gradient-to-r from-transparent via-[#26A17B]/[0.10] to-transparent blur-2xl" />

          {/* Compositor-only drifting atmospheric aurora mesh orbs */}
          <div className="animate-byox-ambient absolute left-[4%] top-[4%] w-[280px] sm:w-[480px] h-[220px] sm:h-[340px] rounded-full bg-[#0052FF]/[0.15] blur-[95px] sm:blur-[120px]" />
          <div className="animate-byox-ambient-alt absolute right-[4%] top-[8%] w-[260px] sm:w-[440px] h-[200px] sm:h-[320px] rounded-full bg-[#FF5B22]/[0.11] blur-[95px] sm:blur-[115px]" />
          <div className="animate-byox-ambient absolute left-[28%] top-[36%] w-[260px] sm:w-[420px] h-[200px] sm:h-[280px] rounded-full bg-[#6366F1]/[0.10] blur-[95px] sm:blur-[115px]" />
          <div className="animate-byox-ambient-alt absolute right-[20%] bottom-[12%] w-[240px] sm:w-[400px] h-[180px] sm:h-[260px] rounded-full bg-[#26A17B]/[0.13] blur-[95px] sm:blur-[110px]" />

          {/* Bottom soft transition fade into obsidian ticker */}
          <div className="absolute inset-x-0 bottom-0 h-28 sm:h-36 bg-gradient-to-t from-white via-white/75 to-transparent" />
        </motion.div>

        <div className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-6 rounded-[36px]">
          {/* Subtle inner crown spotlight directly framing hero copy */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[360px] sm:w-[760px] h-[240px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,82,255,0.08),transparent_70%)] blur-xl z-0"
          />
          {/* === Floating Animated Trust & Brand Icon Tiles (Desktop Flanking) === */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-x-0 top-0 h-[520px] overflow-visible z-0"
          >
            {/* Upper-Left: Verified Protection Shield */}
            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: [0, -10, 0], rotate: [-4, 2, -4] }}
              transition={{
                opacity: { duration: 0.55, delay: 0.25 },
                scale: { type: 'spring', stiffness: 260, damping: 20, delay: 0.25 },
                y: { duration: 5.4, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.2, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="absolute left-6 xl:left-14 top-14 flex items-center justify-center w-16 h-16 rounded-2xl bg-white/92 backdrop-blur-xl ring-1 ring-slate-200/80 shadow-[0_22px_48px_-14px_rgba(0,82,255,0.28)]"
            >
              <span className="absolute inset-0 rounded-2xl bg-[#0052FF]/10 animate-ping [animation-duration:3.4s]" />
              <div className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-[#EEF4FF] to-[#DBEAFE] text-[#0052FF] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
              </div>
            </motion.div>

            {/* Lower-Left: Fast Delivery Lightning */}
            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: [0, -12, 0], rotate: [5, -2, 5] }}
              transition={{
                opacity: { duration: 0.55, delay: 0.42 },
                scale: { type: 'spring', stiffness: 260, damping: 20, delay: 0.42 },
                y: { duration: 6.1, delay: 0.5, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="absolute left-12 xl:left-28 top-[300px] flex items-center justify-center w-14 h-14 rounded-2xl bg-white/92 backdrop-blur-xl ring-1 ring-slate-200/80 shadow-[0_22px_44px_-14px_rgba(255,91,34,0.28)]"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFF1EB] to-[#FFE0D4] text-[#FF5B22] flex items-center justify-center">
                <motion.span
                  animate={{ scale: [1, 1.14, 1] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex"
                >
                  <Zap className="w-5 h-5 fill-[#FF5B22]/20 stroke-[2.2]" />
                </motion.span>
              </div>
            </motion.div>

            {/* Upper-Right: USDT Settlement Tether Tile */}
            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: [0, -11, 0], rotate: [4, -3, 4] }}
              transition={{
                opacity: { duration: 0.55, delay: 0.32 },
                scale: { type: 'spring', stiffness: 260, damping: 20, delay: 0.32 },
                y: { duration: 5.8, delay: 0.25, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 7.6, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="absolute right-6 xl:right-14 top-16 flex items-center justify-center w-16 h-16 rounded-2xl bg-white/92 backdrop-blur-xl ring-1 ring-slate-200/80 shadow-[0_22px_48px_-14px_rgba(38,161,123,0.3)]"
            >
              <span className="absolute inset-0 rounded-2xl bg-[#26A17B]/10 animate-ping [animation-duration:3.8s]" />
              <div className="relative w-11 h-11 rounded-xl bg-[#26A17B] text-white flex items-center justify-center shadow-inner">
                <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                  <path d="M6.5 6.8h11v2.6h-4.1v2.1c2.8.15 4.9.72 4.9 1.4 0 .68-2.1 1.25-4.9 1.4v4.2h-2.8v-4.2c-2.8-.15-4.9-.72-4.9-1.4 0-.68 2.1-1.25 4.9-1.4V9.4H6.5V6.8z" fill="currentColor" />
                  <ellipse cx="12" cy="12.9" rx="5.1" ry="1.05" stroke="#26A17B" strokeWidth="0.9" opacity="0.55" />
                </svg>
              </div>
            </motion.div>

            {/* Lower-Right: Private & Encrypted Lock */}
            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: [0, -9, 0], rotate: [-5, 3, -5] }}
              transition={{
                opacity: { duration: 0.55, delay: 0.48 },
                scale: { type: 'spring', stiffness: 260, damping: 20, delay: 0.48 },
                y: { duration: 6.4, delay: 0.7, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 8.4, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="absolute right-12 xl:right-28 top-[308px] flex items-center justify-center w-14 h-14 rounded-2xl bg-[#070B14] text-white ring-1 ring-white/15 shadow-[0_24px_48px_-14px_rgba(7,11,20,0.45)]"
            >
              <motion.span
                animate={{ rotate: [0, -8, 8, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
                className="inline-flex"
              >
                <Lock className="w-5 h-5 text-[#60A5FA] stroke-[2.2]" />
              </motion.span>
            </motion.div>
          </div>

          {/* === Centered Hero Copy & Signature Memoji === */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
            className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center pt-2 sm:pt-4"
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
              {/* Animated Verified Badge */}
              <motion.span
                initial={{ scale: 0, rotate: -25 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.35 }}
                aria-hidden="true"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0052FF] text-white ring-2 ring-white shadow-[0_8px_20px_-4px_rgba(0,82,255,0.6)] flex items-center justify-center"
              >
                <span className="absolute inset-0 rounded-full bg-[#0052FF]/40 animate-ping [animation-duration:2.6s]" />
                <Check className="relative w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3]" />
              </motion.span>
            </motion.div>

            {/* Quiet centered editorial kicker */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
              className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-[#0052FF] mb-4"
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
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

            {/* Centered Real-Business Metrics Row with Animated Icons */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.28, ease: EASE_OUT }}
              className="grid grid-cols-3 gap-2.5 sm:gap-8 pt-5 sm:pt-6 border-t border-slate-200/80 max-w-[600px] w-full mx-auto"
            >
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <motion.span
                    animate={{ rotate: [0, 360] }}
                    transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
                    aria-hidden="true"
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#EEF4FF] text-[#0052FF] flex items-center justify-center shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2]" />
                  </motion.span>
                  <div className="font-display font-extrabold text-lg sm:text-2xl text-[#070B14] tabular-nums">
                    1 + 3
                  </div>
                </div>
                <div className="text-[10.5px] sm:text-xs text-slate-500 mt-1 leading-tight">
                  Active + repl.
                </div>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <motion.span
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                    aria-hidden="true"
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2]" />
                  </motion.span>
                  <div className="font-display font-extrabold text-lg sm:text-2xl text-[#070B14] tabular-nums">
                    <AnimatedCounter target={4850} suffix="+" />
                  </div>
                </div>
                <div className="text-[10.5px] sm:text-xs text-slate-500 mt-1 leading-tight">
                  Assets delivered
                </div>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <motion.span
                    animate={{ rotate: [0, -10, 10, 0] }}
                    transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
                    aria-hidden="true"
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#FFF1EB] text-[#FF5B22] flex items-center justify-center shrink-0"
                  >
                    <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2]" />
                  </motion.span>
                  <div className="font-display font-extrabold text-lg sm:text-2xl text-[#070B14] tabular-nums">
                    10–20m
                  </div>
                </div>
                <div className="text-[10.5px] sm:text-xs text-slate-500 mt-1 leading-tight">
                  Avg. BM setup
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* === Centered Wide Interactive Obsidian Command Deck === */}
          <div className="mt-10 sm:mt-14 perspective-stage flex justify-center">
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.18, ease: EASE_OUT }}
              style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
              className="relative w-full max-w-[1000px] py-3 sm:py-5"
            >
              {/* Ambient layered backlight beneath deck */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-6 sm:-inset-x-10 bottom-0 top-10 rounded-[40px] bg-gradient-to-r from-[#0052FF]/22 via-[#1B6BFF]/14 to-[#26A17B]/20 blur-3xl opacity-80"
              />

              {/* Floating Meta 3D glass tile (top-left) */}
              <motion.div
                aria-hidden="true"
                style={{ transform: 'translateZ(52px)' }}
                animate={{ y: [0, -10, 0], rotate: [-4, 2, -4] }}
                transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut' }}
                className="hidden sm:flex absolute -top-3 -left-4 z-20 w-[64px] h-[64px] rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_24px_48px_-14px_rgba(0,82,255,0.4)] items-center justify-center ring-1 ring-white"
              >
                <PlatformIcon platform="Meta" className="w-9 h-9" />
              </motion.div>

              {/* Floating Instagram 3D glass tile (bottom-right) */}
              <motion.div
                aria-hidden="true"
                style={{ transform: 'translateZ(54px)' }}
                animate={{ y: [0, -9, 0], rotate: [4, -2, 4] }}
                transition={{ duration: 5.8, delay: 0.4, repeat: Infinity, ease: 'easeInOut' }}
                className="hidden sm:flex absolute -bottom-3 -right-4 z-20 w-[60px] h-[60px] rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_24px_48px_-14px_rgba(221,42,123,0.4)] items-center justify-center ring-1 ring-white"
              >
                <InstagramBadgeIcon className="w-9 h-9" />
              </motion.div>

              {/* Gradient Hairline Hardware Bezel */}
              <div className="relative rounded-[24px] sm:rounded-[30px] p-[1px] bg-gradient-to-br from-[#0052FF]/55 via-slate-600/35 to-[#26A17B]/50 shadow-[0_40px_110px_-28px_rgba(7,11,20,0.52)]">
                <div className="byox-hero-sheen relative rounded-[23px] sm:rounded-[29px] bg-[#070B14] text-white overflow-hidden">
                  {/* Subtle internal top-left radial glow */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#0052FF]/20 blur-[90px]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#26A17B]/18 blur-[90px]"
                  />

                  {/* Top Command Header & Animated Desk Dock */}
                  <div className="relative z-10 px-4 sm:px-6 pt-4 pb-3.5 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 bg-white/[0.02]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ByoxLogo compact dark />
                        <span className="hidden sm:inline-block h-4 w-px bg-white/15" aria-hidden="true" />
                        <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium text-emerald-300">
                          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                          </span>
                          <span>Instant Desk</span>
                        </div>
                      </div>
                      <span className="sm:hidden text-[10.5px] font-medium text-emerald-300 inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Live
                      </span>
                    </div>

                    {/* Horizontal Segmented Desk Switcher */}
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.06] ring-1 ring-white/[0.08] w-full lg:w-auto">
                      {(
                        [
                          { id: 'agency', icon: ShoppingCart, label: 'Agency', full: 'Agency Accounts' },
                          { id: 'fb_accounts', icon: UserCheck, label: 'Profiles', full: 'FB Profiles' },
                          { id: 'fb_pages', icon: Flag, label: 'Pages', full: 'FB Pages' },
                          { id: 'bms', icon: Building2, label: 'BMs', full: 'Business Mgr' },
                        ] as const
                      ).map((tab) => {
                        const active = heroDesk === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setHeroDesk(tab.id)}
                            className={`relative flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              active ? 'text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="heroConsoleActiveTab"
                                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#0052FF] to-[#1D6BFF] shadow-[0_8px_20px_-6px_rgba(0,82,255,0.65)]"
                              />
                            )}
                            <tab.icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                            <span className="relative z-10 sm:hidden">{tab.label}</span>
                            <span className="relative z-10 hidden sm:inline">{tab.full}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Two-Column Executive Deck Content */}
                  <div className="relative z-10 p-4 sm:p-6">
                    <AnimatePresence mode="wait">
                      {(() => {
                        const deskMap = {
                          agency: {
                            heading: 'Meta Agency Ad Accounts',
                            sub: 'High-trust accounts engineered for serious scaling · 1 + 3 repl.',
                            accent: 'from-[#0052FF]/25 to-[#1D6BFF]/10',
                            accentDot: 'bg-[#60A5FA]',
                            shieldTitle: '3-Replacement Shield',
                            shieldValue: '4 Accounts Total',
                            shieldSub: '1 active + 3 free replacement credits included',
                            shieldPct: 100,
                            steps: [
                              { label: 'USDT Wallet Verified', detail: 'TRC20 / BEP20 ready' },
                              { label: 'BM ID Assignment', detail: 'Up to 3 IDs per order' },
                              { label: 'Account Shared Live', detail: '10–20 min dispatch' },
                            ],
                            stats: [
                              { label: 'Package Price', value: '$20', tone: 'text-white' },
                              { label: 'Avg. Dispatch', value: '10–20m', tone: 'text-[#60A5FA]' },
                              { label: 'Included Credits', value: '1 + 3', tone: 'text-emerald-300' },
                            ],
                            pkgs: CATALOG_PACKAGES.filter((p) => p.id === 'meta-blackhat-agency'),
                          },
                          fb_accounts: {
                            heading: 'FB Accounts with Mail',
                            sub: 'Clean, verified Facebook profiles handed off with full email access.',
                            accent: 'from-[#6366F1]/25 to-[#0052FF]/10',
                            accentDot: 'bg-indigo-300',
                            shieldTitle: 'Full Mail Handoff',
                            shieldValue: 'Original Email',
                            shieldSub: 'Delivered cleanly with login verification',
                            shieldPct: 92,
                            steps: [
                              { label: 'Profile Health Check', detail: 'Clean active history' },
                              { label: 'Original Mail Paired', detail: 'Full inbox recovery' },
                              { label: 'Direct Encrypted Delivery', detail: 'Under 15 min avg.' },
                            ],
                            stats: [
                              { label: 'Per Profile', value: '$10', tone: 'text-white' },
                              { label: 'Access Type', value: 'With Mail', tone: 'text-[#60A5FA]' },
                              { label: 'Avg. Dispatch', value: '< 15m', tone: 'text-emerald-300' },
                            ],
                            pkgs: CATALOG_PACKAGES.filter((p) => p.id === 'fb-account-mail'),
                          },
                          fb_pages: {
                            heading: 'Ready-to-Launch FB Pages',
                            sub: 'Zero-strike Facebook pages transferred smoothly into your BM or profile.',
                            accent: 'from-[#FF5B22]/22 to-[#0052FF]/10',
                            accentDot: 'bg-orange-300',
                            shieldTitle: 'Policy Cleanliness',
                            shieldValue: 'Zero Strikes',
                            shieldSub: 'Pre-checked page quality before transfer',
                            shieldPct: 96,
                            steps: [
                              { label: 'Page Status Audit', detail: 'Policy-clean verified' },
                              { label: 'Admin Invite Issued', detail: 'Sent to your FB / BM' },
                              { label: 'Transfer Confirmed', detail: 'Ready for ads' },
                            ],
                            stats: [
                              { label: 'Per Page', value: '$10', tone: 'text-white' },
                              { label: 'Quality Score', value: 'Clean', tone: 'text-[#60A5FA]' },
                              { label: 'Avg. Transfer', value: '< 15m', tone: 'text-emerald-300' },
                            ],
                            pkgs: CATALOG_PACKAGES.filter((p) => p.id === 'fb-page-ready'),
                          },
                          bms: {
                            heading: 'Business Managers (BM)',
                            sub: 'Choose Standard, 250 Limit, or Verified 2K daily cap tiers.',
                            accent: 'from-[#26A17B]/25 to-[#0052FF]/10',
                            accentDot: 'bg-emerald-300',
                            shieldTitle: 'Top Daily Spend Tier',
                            shieldValue: '$2,000 / day',
                            shieldSub: '3 verified BM tiers available on demand',
                            shieldPct: 88,
                            steps: [
                              { label: 'Tier Selected', detail: 'Standard / 250 / 2K' },
                              { label: 'Invite Link Prepared', detail: 'Sent to your email' },
                              { label: 'Full Ownership Transfer', detail: 'Ready to share assets' },
                            ],
                            stats: [
                              { label: 'Tier Range', value: '$10–$50', tone: 'text-white' },
                              { label: 'Max Daily Cap', value: '$2,000', tone: 'text-[#60A5FA]' },
                              { label: 'Handoff', value: 'Email', tone: 'text-emerald-300' },
                            ],
                            pkgs: CATALOG_PACKAGES.filter((p) =>
                              ['meta-bm-standard', 'meta-bm-250-limit', 'meta-bm-2k-verified'].includes(p.id)
                            ),
                          },
                        }[heroDesk];

                        return (
                          <motion.div
                            key={heroDesk}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.24, ease: EASE_OUT }}
                            className="grid grid-cols-1 lg:grid-cols-12 gap-5"
                          >
                            {/* Left Column: Active Desk Header, Metrics & Real Orderable Packages */}
                            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                              <div>
                                <div className="flex items-start justify-between gap-3 mb-4">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className={`w-2 h-2 rounded-full ${deskMap.accentDot}`} />
                                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                                        BYOX Verified Desk
                                      </span>
                                    </div>
                                    <h2 className="font-display font-bold text-lg sm:text-xl text-white leading-snug">
                                      {deskMap.heading}
                                    </h2>
                                    <p className="text-xs sm:text-[13px] text-slate-400 mt-1 leading-relaxed">
                                      {deskMap.sub}
                                    </p>
                                  </div>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25 text-[11px] font-semibold shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    In stock
                                  </span>
                                </div>

                                {/* 3 Crisp Hairline KPI Cards */}
                                <div className="grid grid-cols-3 gap-2.5 mb-4">
                                  {deskMap.stats.map((st, idx) => (
                                    <motion.div
                                      key={st.label}
                                      initial={{ opacity: 0, y: 8 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      transition={{ duration: 0.28, delay: idx * 0.05, ease: EASE_OUT }}
                                      className="rounded-xl bg-white/[0.04] ring-1 ring-white/[0.08] px-3 py-2.5 text-left"
                                    >
                                      <div className={`font-display font-bold text-sm sm:text-base tabular-nums ${st.tone}`}>
                                        {st.value}
                                      </div>
                                      <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                                        {st.label}
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>

                                {/* Real Orderable Package Rows */}
                                <div className="space-y-2.5">
                                  {deskMap.pkgs.map((pkg, idx) => (
                                    <motion.div
                                      key={pkg.id}
                                      initial={{ opacity: 0, x: -8 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ duration: 0.26, delay: 0.06 + idx * 0.05, ease: EASE_OUT }}
                                      whileHover={{ y: -1, backgroundColor: 'rgba(255,255,255,0.08)' }}
                                      className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.045] ring-1 ring-white/[0.09] hover:ring-[#0052FF]/60 transition-all"
                                    >
                                      <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-sm">
                                          <PlatformIcon platform={pkg.platform} className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-xs sm:text-sm font-semibold text-white truncate">
                                            {pkg.title}
                                          </div>
                                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                            {pkg.replacements > 0
                                              ? `1 active + ${pkg.replacements} free replacements`
                                              : pkg.spendTier}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 shrink-0">
                                        <span className="font-display font-bold text-sm sm:text-base text-white tabular-nums">
                                          {formatUsd(pkg.priceUsd).replace('.00', '')}
                                        </span>
                                        <motion.button
                                          type="button"
                                          whileHover={{ scale: 1.04 }}
                                          whileTap={{ scale: 0.96 }}
                                          onClick={() => onSelectPackage(pkg)}
                                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0052FF] hover:bg-[#1D6BFF] text-white text-xs font-semibold shadow-[0_8px_20px_-6px_rgba(0,82,255,0.7)] transition-colors whitespace-nowrap cursor-pointer"
                                        >
                                          Order
                                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                                        </motion.button>
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Right Column: Live Delivery Pipeline & Shield Telemetry */}
                            <div className="lg:col-span-5 flex flex-col justify-between gap-3.5">
                              {/* Animated Replacement / Quality Shield Card */}
                              <div className={`rounded-2xl p-4 bg-gradient-to-br ${deskMap.accent} ring-1 ring-white/[0.1]`}>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/85">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                                    {deskMap.shieldTitle}
                                  </span>
                                  <span className="font-display text-xs font-bold text-white tabular-nums">
                                    {deskMap.shieldValue}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-black/35 overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${deskMap.shieldPct}%` }}
                                    transition={{ duration: 0.65, ease: EASE_OUT }}
                                    className="h-full rounded-full bg-gradient-to-r from-[#0052FF] via-[#60A5FA] to-[#26A17B]"
                                  />
                                </div>
                                <p className="text-[11px] text-slate-300 mt-2">
                                  {deskMap.shieldSub}
                                </p>
                              </div>

                              {/* Animated 3-Step Delivery Pipeline */}
                              <div className="rounded-2xl p-4 bg-white/[0.035] ring-1 ring-white/[0.08] flex-1">
                                <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-3">
                                  Live Fulfillment Flow
                                </div>
                                <div className="space-y-3">
                                  {deskMap.steps.map((step, idx) => (
                                    <motion.div
                                      key={step.label}
                                      initial={{ opacity: 0, x: 8 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ duration: 0.28, delay: 0.1 + idx * 0.08, ease: EASE_OUT }}
                                      className="flex items-start gap-3"
                                    >
                                      <div className="relative flex flex-col items-center shrink-0">
                                        <span className="w-6 h-6 rounded-full bg-[#0052FF]/20 ring-1 ring-[#60A5FA]/45 text-[#60A5FA] flex items-center justify-center text-[10px] font-bold">
                                          {idx + 1}
                                        </span>
                                        {idx < deskMap.steps.length - 1 && (
                                          <span className="w-px h-4 bg-white/15 mt-1" aria-hidden="true" />
                                        )}
                                      </div>
                                      <div className="min-w-0 pt-0.5">
                                        <div className="text-xs font-semibold text-white leading-tight">
                                          {step.label}
                                        </div>
                                        <div className="text-[11px] text-slate-400 mt-0.5">
                                          {step.detail}
                                        </div>
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>
                              </div>

                              {/* Compact USDT Settlement & Workspace Action */}
                              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/[0.045] ring-1 ring-white/[0.08]">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-[#26A17B]/20 text-emerald-300 flex items-center justify-center shrink-0">
                                    <Wallet className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-white truncate">
                                      USDT · TRC20 &amp; BEP20
                                    </div>
                                    <div className="text-[10.5px] text-slate-400 truncate">
                                      Wallet ledger included
                                    </div>
                                  </div>
                                </div>
                                <motion.button
                                  type="button"
                                  whileHover={{ x: 2 }}
                                  onClick={() => (userProfile ? onGoToDashboard('overview') : onOpenAuth('signup'))}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#60A5FA] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  Open desk
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </motion.button>
                              </div>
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

      {/* === Premium Obsidian Executive Ticker Marquee === */}
      <div className="relative bg-[#070B14] border-y border-white/[0.08] py-3.5 sm:py-4 overflow-hidden select-none">
        {/* Subtle top & bottom electric accent hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#0052FF]/55 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#26A17B]/45 to-transparent"
        />

        {/* Pinned left Live Catalog anchor on desktop */}
        <div className="hidden md:flex items-center gap-2.5 pl-6 pr-8 absolute left-0 top-0 bottom-0 z-20 bg-gradient-to-r from-[#070B14] via-[#070B14] to-transparent">
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/90 whitespace-nowrap">
            Live Desk
          </span>
          <span className="h-3.5 w-px bg-white/15 ml-1" aria-hidden="true" />
        </div>

        {/* Edge fade masks for seamless entry/exit */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 md:left-[120px] top-0 bottom-0 w-12 sm:w-20 z-10 bg-gradient-to-r from-[#070B14] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-14 sm:w-24 z-10 bg-gradient-to-l from-[#070B14] to-transparent"
        />

        {/* Continuous smooth marquee loop */}
        <div className="animate-byox-marquee flex items-center gap-3 sm:gap-4 whitespace-nowrap hover:[animation-play-state:paused]">
          {(() => {
            const tickerItems = [
              { label: 'Meta Black Hat Agency', price: '$20', tone: 'text-[#60A5FA]', icon: ShoppingCart, iconTone: 'text-[#60A5FA] bg-[#0052FF]/15' },
              { label: '1 + 3 Free Replacements', price: 'Shield', tone: 'text-emerald-300', icon: RefreshCw, iconTone: 'text-emerald-300 bg-emerald-500/15' },
              { label: 'FB Account + Original Mail', price: '$10', tone: 'text-[#60A5FA]', icon: UserCheck, iconTone: 'text-indigo-300 bg-indigo-500/15' },
              { label: 'Clean FB Page Ready', price: '$10', tone: 'text-[#60A5FA]', icon: Flag, iconTone: 'text-orange-300 bg-[#FF5B22]/15' },
              { label: 'Standard Business Manager', price: '$10', tone: 'text-[#60A5FA]', icon: Building2, iconTone: 'text-sky-300 bg-sky-500/15' },
              { label: '250 Daily Limit BM', price: '$20', tone: 'text-[#60A5FA]', icon: Zap, iconTone: 'text-amber-300 bg-amber-500/15' },
              { label: '2K Verified BM', price: '$50', tone: 'text-emerald-300', icon: ShieldCheck, iconTone: 'text-emerald-300 bg-emerald-500/15' },
              { label: 'USDT TRC20 & BEP20 Only', price: 'Instant', tone: 'text-emerald-300', icon: Wallet, iconTone: 'text-emerald-300 bg-[#26A17B]/20' },
            ];
            return [...tickerItems, ...tickerItems].map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={`${item.label}-${i}`}
                  aria-hidden={i >= tickerItems.length}
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.04] ring-1 ring-white/[0.08] hover:bg-white/[0.07] hover:ring-[#0052FF]/45 transition-colors"
                >
                  <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${item.iconTone}`}>
                    <Icon className="w-3.5 h-3.5 stroke-[2.2]" />
                  </span>
                  <span className="font-display font-semibold text-[12.5px] sm:text-[13px] text-white/90 tracking-[-0.01em]">
                    {item.label}
                  </span>
                  <span className="h-3 w-px bg-white/15" aria-hidden="true" />
                  <span className={`text-[12px] font-bold tabular-nums ${item.tone}`}>
                    {item.price}
                  </span>
                </div>
              );
            });
          })()}
        </div>
      </div>

      {/* === Asymmetric Bento Feature Showcase ("Why BYOX?") === */}
      <section id="why" className="py-14 sm:py-24 bg-white">
        <div className="relative max-w-[1380px] mx-auto px-4 sm:px-6">
          {/* Subtle decorative radial accent wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[520px] sm:w-[760px] h-[220px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,82,255,0.06),transparent_70%)]"
          />

          {/* Refined Editorial Header */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="relative max-w-3xl mx-auto text-center mb-10 sm:mb-14"
          >
            <div className="inline-flex items-center gap-3 text-[11.5px] font-bold uppercase tracking-[0.16em] text-[#0052FF] mb-3.5">
              <span className="h-px w-7 bg-gradient-to-r from-transparent to-[#0052FF]/60" aria-hidden="true" />
              <span>Why BYOX</span>
              <span className="h-px w-7 bg-gradient-to-l from-transparent to-[#0052FF]/60" aria-hidden="true" />
            </div>
            <h2
              className="font-display font-extrabold tracking-[-0.03em] text-[#070B14] leading-[1.06] mb-4"
              style={{ fontSize: 'clamp(1.95rem, 3.8vw, 3.35rem)', textWrap: 'balance' }}
            >
              Your Growth,{' '}
              <span className="bg-gradient-to-r from-[#0052FF] via-[#1B6BFF] to-[#003ECC] bg-clip-text text-transparent">
                Our Infrastructure
              </span>
            </h2>
            <p className="text-sm sm:text-[16.5px] text-slate-600 leading-relaxed max-w-[610px] mx-auto">
              Built for serious media buyers, D2C brands, and agencies. Every account comes with a self-service issuance console, USDT wallet ledger, multi-BM redundancy, and full audit visibility.
            </p>
          </motion.div>

          {/* Asymmetric Executive Bento Grid */}
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
            {/* Large Interactive 1 + 3 Replacement Shield Card */}
            <motion.div
              onMouseMove={handleCardSpotlight}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              whileHover={{ y: -3 }}
              className="byox-spotlight lg:col-span-7 relative rounded-[28px] bg-gradient-to-br from-[#F8FAFF] via-white to-[#EEF4FF]/65 ring-1 ring-slate-200/85 p-5 sm:p-8 flex flex-col justify-between sm:min-h-[340px] shadow-[0_18px_48px_-30px_rgba(7,11,20,0.16)] hover:shadow-[0_28px_68px_-28px_rgba(0,82,255,0.22)] transition-shadow overflow-hidden"
            >
              {/* Architectural subtle grid accent */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 w-64 h-64 bg-[linear-gradient(to_right,rgba(0,82,255,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,82,255,0.045)_1px,transparent_1px)] bg-[size:28px_28px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_72%)]"
              />

              <div className="relative z-10">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#0052FF] to-[#003ECC] text-white flex items-center justify-center shadow-[0_12px_28px_-10px_rgba(0,82,255,0.65)]">
                    <RefreshCw className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <div className="text-right">
                    <div className="font-display font-extrabold text-xl sm:text-2xl text-[#070B14] tabular-nums leading-none">
                      4 Accounts
                    </div>
                    <div className="text-[11px] font-semibold text-[#0052FF] mt-1">
                      Per $20 Agency Line
                    </div>
                  </div>
                </div>

                <h3 className="font-display font-bold text-xl sm:text-[26px] text-[#070B14] tracking-[-0.02em] mb-2">
                  1 Account + 3 Replacements Included
                </h3>
                <p className="text-sm text-slate-600 max-w-[540px] leading-relaxed">
                  Never lose campaign momentum in Trading, Forex, Stock market, Games, or Health. Trigger a replacement inside your dashboard and watch every credit update live.
                </p>

                {/* Interactive 4-Slot Credit Timeline */}
                <div className="mt-5 grid grid-cols-4 gap-2 sm:gap-2.5">
                  {[
                    {
                      slot: '01',
                      label: 'Primary',
                      state: demoReplaced ? 'replaced' : 'flagged',
                      statusText: demoReplaced ? 'Replaced' : 'Flagged',
                    },
                    {
                      slot: '02',
                      label: 'Credit 1',
                      state: demoReplaced ? 'active' : 'ready',
                      statusText: demoReplaced ? 'Active' : 'Ready',
                    },
                    {
                      slot: '03',
                      label: 'Credit 2',
                      state: 'ready',
                      statusText: 'Ready',
                    },
                    {
                      slot: '04',
                      label: 'Credit 3',
                      state: 'ready',
                      statusText: 'Ready',
                    },
                  ].map((item) => {
                    const cls =
                      item.state === 'active'
                        ? 'bg-emerald-50 ring-emerald-300/80 text-emerald-800'
                        : item.state === 'flagged'
                          ? 'bg-amber-50/90 ring-amber-300/75 text-amber-800'
                          : item.state === 'replaced'
                            ? 'bg-slate-100 ring-slate-200 text-slate-500'
                            : 'bg-white ring-slate-200/85 text-slate-700';
                    const dotCls =
                      item.state === 'active'
                        ? 'bg-emerald-500'
                        : item.state === 'flagged'
                          ? 'bg-amber-500'
                          : item.state === 'replaced'
                            ? 'bg-slate-400'
                            : 'bg-[#0052FF]/45';
                    return (
                      <motion.div
                        key={item.slot}
                        layout
                        transition={{ duration: 0.28, ease: EASE_OUT }}
                        className={`rounded-xl ring-1 px-2.5 py-2.5 transition-colors ${cls}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-semibold opacity-70">
                            #{item.slot}
                          </span>
                          <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
                        </div>
                        <div className="text-[11px] font-bold truncate mt-1">
                          {item.statusText}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive live mini demo bar */}
              <div className="relative z-10 mt-5 sm:mt-6 p-3.5 sm:p-4 rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-[0_8px_24px_-16px_rgba(7,11,20,0.16)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] flex items-center justify-center shrink-0">
                    <PlatformIcon platform="Meta" className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={demoReplaced ? 'replaced' : 'original'}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18 }}
                      >
                        <div className="font-mono text-xs sm:text-[13px] font-bold text-[#070B14] truncate">
                          {demoReplaced ? 'ACT-BH-904218 · Live' : 'ACT-BH-482105 · Flagged'}
                        </div>
                        <div className="text-[11.5px] text-slate-500">
                          {demoReplaced
                            ? 'Fresh agency account issued · 2 credits left'
                            : 'Click to simulate instant replacement · 3 credits left'}
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setDemoReplaced((v) => !v)}
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#070B14] hover:bg-[#0052FF] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
                >
                  <RefreshCw className={`w-3.5 h-3.5 transition-transform duration-300 ${demoReplaced ? 'rotate-180' : ''}`} />
                  {demoReplaced ? 'Reset Demo' : 'Test Replacement'}
                </motion.button>
              </div>
            </motion.div>

            {/* Right Dark Obsidian Multi-BM Redundancy Vault */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT }}
              whileHover={{ y: -3 }}
              className="lg:col-span-5 rounded-[28px] bg-[#070B14] text-white p-5 sm:p-8 flex flex-col justify-between sm:min-h-[340px] relative overflow-hidden ring-1 ring-white/10 shadow-[0_28px_68px_-28px_rgba(7,11,20,0.48)]"
            >
              <img
                src={DARK_WAVE_ART}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-40"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/70 to-[#0052FF]/12"
              />

              <div className="relative z-10">
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 text-[#60A5FA] flex items-center justify-center">
                    <Layers className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                    <span className="relative flex h-2 w-2" aria-hidden="true">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                    </span>
                    Redundant Sync
                  </span>
                </div>

                <h3 className="font-display font-bold text-xl sm:text-[26px] tracking-[-0.02em] mb-2">
                  Up to 3 Business Manager IDs
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Share every issued agency account across your primary BM and two backup portfolios for zero-downtime team scaling.
                </p>
              </div>

              {/* Connected BM Node Stack */}
              <div className="relative z-10 mt-6 space-y-2.5">
                {[
                  { tag: 'BM 01', role: 'Primary Portfolio', mask: '840•••91', status: 'Synced' },
                  { tag: 'BM 02', role: 'Backup Redundancy', mask: '619•••42', status: 'Standby' },
                  { tag: 'BM 03', role: 'Team Scale Access', mask: '305•••78', status: 'Linked' },
                ].map((bm, idx) => (
                  <motion.div
                    key={bm.tag}
                    whileHover={{ x: 4, backgroundColor: 'rgba(255,255,255,0.1)' }}
                    transition={{ duration: 0.16 }}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.06] backdrop-blur-md ring-1 ring-white/[0.12] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[10.5px] font-bold text-[#60A5FA] bg-[#0052FF]/20 ring-1 ring-[#60A5FA]/30 px-2 py-0.5 rounded-md shrink-0">
                        {bm.tag}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {bm.role}
                        </div>
                        <div className="font-mono text-[10.5px] text-slate-400">
                          ID · {bm.mask}
                        </div>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-semibold shrink-0 ${idx === 0 ? 'text-emerald-300' : 'text-slate-300'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${idx === 0 ? 'bg-emerald-400' : 'bg-[#60A5FA]'}`} />
                      {bm.status}
                    </span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* Bottom 3-Step Executive Process Row */}
            {[
              {
                num: '01',
                icon: UserCheck,
                iconBg: 'bg-[#EEF4FF] text-[#0052FF]',
                title: 'Sign up with Email or Google',
                desc: 'Create your private BYOX workspace and authenticate securely in seconds with encrypted session access.',
                meta: 'Instant Workspace',
              },
              {
                num: '02',
                icon: Wallet,
                iconBg: 'bg-emerald-50 text-emerald-600',
                title: 'Fund wallet & configure accounts',
                desc: 'Deposit USDT on TRC20 or BEP20, submit your TxID for verification, then choose your niche and BM IDs.',
                meta: 'TRC20 · BEP20 Verified',
              },
              {
                num: '03',
                icon: ShieldCheck,
                iconBg: 'bg-[#FFF1EB] text-[#FF5B22]',
                title: 'Manage users & track every action',
                desc: 'Every login, wallet entry, account order, and admin approval lands cleanly in your exportable audit log.',
                meta: 'Full Audit History',
              },
            ].map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: i * 0.08, ease: EASE_OUT }}
                  whileHover={{ y: -3 }}
                  className="group lg:col-span-4 relative rounded-2xl bg-[#F8FAFF]/80 hover:bg-white ring-1 ring-slate-200/80 hover:ring-[#0052FF]/45 p-5 sm:p-6 flex flex-col justify-between transition-all shadow-[0_10px_30px_-24px_rgba(7,11,20,0.14)] hover:shadow-[0_22px_48px_-24px_rgba(0,82,255,0.2)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${step.iconBg}`}>
                        <Icon className="w-5 h-5 stroke-[2.1]" />
                      </div>
                      <span className="font-display font-extrabold text-2xl text-slate-200 group-hover:text-[#0052FF]/35 transition-colors tabular-nums leading-none">
                        {step.num}
                      </span>
                    </div>
                    <h4 className="font-display font-bold text-base sm:text-[18px] text-[#070B14] tracking-[-0.015em] mb-2">
                      {step.title}
                    </h4>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-slate-200/70 flex items-center justify-between text-[11.5px] font-semibold">
                    <span className="text-slate-500">{step.meta}</span>
                    <span className="inline-flex items-center gap-1 text-[#0052FF]">
                      Step {step.num}
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </motion.div>
              );
            })}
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
              <div className="lg:col-span-6 text-center flex flex-col items-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.08em] sm:tracking-[0.09em] uppercase text-white/90 mb-5 sm:mb-7">
                  <span className="h-2 w-2 rounded-full bg-[#26A17B] shrink-0" />
                  <span>Meta Agency Ad Accounts &middot; 24/7</span>
                </div>

                <h2 className="font-display font-bold text-[32px] sm:text-[50px] lg:text-[56px] leading-[1.05] tracking-[-0.03em] text-white text-center">
                  Agency ad
                  <br />
                  account access
                  <br />
                  in{' '}
                  <span className="bg-gradient-to-r from-[#3B82F6] to-[#60A5FA] bg-clip-text text-transparent">
                    15 minutes.
                  </span>
                </h2>

                <p className="mt-4 sm:mt-6 max-w-[460px] mx-auto text-[14px] sm:text-[16.5px] leading-[1.6] text-slate-300/80 text-center">
                  Get a USD Meta agency ad account shared straight to your Business Manager. Account
                  disabled? Get a replacement from your pool. Need more budget? Top up with USDT
                  anytime.
                </p>

                <div className="mt-6 sm:mt-9 w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-4 sm:gap-6">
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
                    className="group inline-flex items-center justify-center gap-1.5 text-[14.5px] sm:text-[15px] font-semibold text-white/95 underline underline-offset-8 decoration-white/30 hover:decoration-[#60A5FA] hover:text-white transition-colors"
                  >
                    How it works
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </a>
                </div>

                <p className="mt-5 sm:mt-7 text-[12px] sm:text-[13px] text-slate-400 text-center">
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
          <div className="flex flex-col items-center text-center gap-5 sm:gap-6 mb-7 sm:mb-9">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              className="max-w-3xl mx-auto text-center"
            >
              <div className="text-xs font-semibold tracking-[0.12em] uppercase text-[#0052FF] mb-2">
                BYOX Services Catalog
              </div>
              <h2
                className="font-display font-extrabold tracking-[-0.03em] text-[#070B14] mb-2.5 leading-[1.06]"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)', textWrap: 'balance' }}
              >
                Agency Accounts, FB Assets &amp; BMs
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-[580px] mx-auto">
                Swipe or browse all verified Meta services — settled seamlessly in USDT with fast setup inside your dashboard.
              </p>
            </motion.div>

            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              {/* Filter Tabs */}
              <div className="w-full sm:w-auto overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex sm:justify-center">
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
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 sm:gap-x-3 gap-y-1.5 mb-6 sm:mb-8 text-xs font-medium text-slate-500 text-center">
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
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] mb-5 sm:mb-6 text-center">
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
            <div className="text-center flex flex-col items-center mb-6">
              <div className="flex items-center justify-center gap-2 text-[#0052FF] text-xs font-bold tracking-[0.12em] mb-2">
                <MessageSquare className="w-4 h-4" />
                DIRECT AGENCY DESK
              </div>
              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] mb-2.5 text-center">
                Need bulk accounts?
              </h3>
              <p className="text-sm text-slate-600 max-w-[440px]">
                Message our onboarding desk for volume pricing, custom BM setups, or priority support.
              </p>
            </div>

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

      {/* Short Sculpted Floating Obsidian Footer */}
      <footer className="bg-white px-3 sm:px-6 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6">
        <div className="relative max-w-[1340px] mx-auto rounded-[28px] sm:rounded-[34px] bg-[#070B14] text-white overflow-hidden border border-slate-900/80 shadow-[0_32px_80px_-28px_rgba(7,11,20,0.48)]">
          {/* Specular Top Royal-Blue Highlight Edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-10 sm:inset-x-24 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/80 to-transparent"
          />

          {/* Soft Depth Glows & Subtle Grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-16 w-[360px] h-[240px] rounded-full bg-[#0052FF]/26 blur-[95px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-12 w-[300px] h-[220px] rounded-full bg-[#26A17B]/16 blur-[90px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
              backgroundSize: '42px 42px',
            }}
          />

          <div className="relative z-10 px-6 sm:px-10 lg:px-12">
            {/* Compact Main Row: Brand + Action */}
            <div className="py-8 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
              <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-3">
                <a
                  href="#home"
                  onClick={(e) => {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center"
                  aria-label="BYOX Home"
                >
                  <ByoxLogo dark showSubtext />
                </a>
                <p className="text-xs sm:text-[13.5px] text-slate-300/80 max-w-[430px] leading-relaxed">
                  Verified Meta agency ad accounts with 1 + 3 replacements, FB assets &amp; BMs — settled exclusively via{' '}
                  <span className="text-[#34D399] font-semibold">USDT</span> TRC20 &amp; BEP20 (Fee {USDT_FEE_PERCENT}% · Min ${USDT_MIN_DEPOSIT_USD}).
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => (userProfile ? onGoToDashboard() : onOpenAuth('signup'))}
                  className="byox-btn-shine inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#0052FF] to-[#1B6BFF] hover:from-[#1460FF] hover:to-[#2B78FF] text-white text-sm font-semibold shadow-[0_14px_34px_-10px_rgba(0,82,255,0.68)] transition-all cursor-pointer whitespace-nowrap"
                >
                  {userProfile ? 'Open Dashboard' : 'Get Started Free'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#accounts"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-slate-100 text-sm font-medium backdrop-blur-md transition-colors whitespace-nowrap"
                >
                  Browse Packages
                </a>
              </div>
            </div>
          </div>

          {/* Sleek Translucent Bottom Navigation & Legal Strip */}
          <div className="relative z-10 border-t border-white/[0.08] bg-white/[0.025] px-6 sm:px-10 lg:px-12 py-4 flex flex-col md:flex-row items-center justify-between gap-3.5 text-xs">
            <div className="text-slate-400 text-center md:text-left shrink-0">
              © {new Date().getFullYear()}{' '}
              <span className="text-white font-semibold">BYOX</span> · Be Your Own Brand
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-5 gap-y-1.5 font-medium text-slate-300/80"
            >
              <a href="#accounts" className="hover:text-white transition-colors">
                Services
              </a>
              <a href="#why" className="hover:text-white transition-colors">
                Why BYOX
              </a>
              <a href="#support" className="hover:text-white transition-colors">
                FAQ
              </a>
              <button
                type="button"
                onClick={() => setActivePolicy('replacement')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Replacement
              </button>
              <button
                type="button"
                onClick={() => setActivePolicy('refund')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Refunds
              </button>
              <button
                type="button"
                onClick={() => setActivePolicy('terms')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setActivePolicy('privacy')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Privacy
              </button>
            </nav>

            <button
              type="button"
              aria-label="Back to top"
              title="Back to top"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-[#0052FF] border border-white/12 text-slate-200 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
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
