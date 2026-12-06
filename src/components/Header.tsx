import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X, Sun, Moon, Search } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface HeaderProps {
    searchTerm: string;
    setSearchTerm: (term: string) => void;
}

const NAV_LINKS = [
    { name: 'Home', href: '/' },
    { name: 'Resources', href: '/resources' },
];

export const Header: React.FC<HeaderProps> = ({ searchTerm, setSearchTerm }) => {
    const { theme, toggleTheme } = useTheme();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
    const [showHeaderSearch, setShowHeaderSearch] = useState(false);
    const menuButtonRef = useRef<HTMLButtonElement>(null);
    const desktopSearchRef = useRef<HTMLInputElement>(null);
    const mobileSearchRef = useRef<HTMLInputElement>(null);
    const isDark = theme === 'dark';
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (location.pathname !== '/') {
            setShowHeaderSearch(false);
            setIsMobileSearchOpen(false);
            return undefined;
        }

        const target = document.getElementById('hero-search');
        if (!target || typeof IntersectionObserver === 'undefined') {
            setShowHeaderSearch(false);
            return undefined;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                const pastHero = !entry.isIntersecting;
                setShowHeaderSearch(pastHero);
                if (!pastHero) {
                    setIsMobileSearchOpen(false);
                }
            },
            { threshold: 0, rootMargin: '-80px 0px 0px 0px' }
        );

        observer.observe(target);
        return () => observer.disconnect();
    }, [location.pathname]);

    useEffect(() => {
        if (!isMenuOpen) return undefined;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsMenuOpen(false);
                menuButtonRef.current?.focus();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isMenuOpen]);

    useEffect(() => {
        if (!isMobileSearchOpen) return undefined;
        const rafId = window.requestAnimationFrame(() => {
            mobileSearchRef.current?.focus();
        });
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsMobileSearchOpen(false);
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            window.cancelAnimationFrame(rafId);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isMobileSearchOpen]);

    // Global "/" and Ctrl/Cmd+K shortcut to focus whichever search input is active
    useEffect(() => {
        if (location.pathname !== '/') return undefined;
        const handleKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            const isEditable = Boolean(
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            );
            const isCmdK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
            const isSlash = !isEditable && !event.ctrlKey && !event.metaKey && !event.altKey && event.key === '/';
            if (!isCmdK && !isSlash) return;

            event.preventDefault();
            if (!showHeaderSearch) {
                const heroInput = document.getElementById('hero-search-input') as HTMLInputElement | null;
                heroInput?.focus();
                heroInput?.select();
                return;
            }
            if (window.matchMedia('(min-width: 1024px)').matches && desktopSearchRef.current) {
                desktopSearchRef.current.focus();
                desktopSearchRef.current.select();
            } else {
                setIsMenuOpen(false);
                setIsMobileSearchOpen(true);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [location.pathname, showHeaderSearch]);

    const handleHomeClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        setIsMenuOpen(false);
        setIsMobileSearchOpen(false);
        navigate('/', { state: { resetHome: Date.now() } });
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    };

    const themeLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';

    return (
        <header className="fixed top-0 left-0 right-0 z-50">
            <div className="absolute inset-0 bg-white/70 dark:bg-void-950/70 backdrop-blur-lg border-b border-slate-200/50 dark:border-white/10 z-0" />

            <div className="relative z-10 max-w-7xl 2xl:max-w-[90%] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="relative flex justify-between items-center h-16">
                    {/* Logo */}
                    <Link to="/" className="shrink-0 flex items-center cursor-pointer" onClick={handleHomeClick}>
                        <img
                            src={`${import.meta.env.BASE_URL}logo.svg`}
                            alt=""
                            aria-hidden="true"
                            width={32}
                            height={32}
                            className="h-8 w-8 mr-2"
                        />
                        <span className="font-display font-bold text-xl tracking-tight text-slate-900 dark:text-white">
                            Aetherfeed
                        </span>
                    </Link>

                    {/* Desktop Nav */}
                    <nav aria-label="Primary" className="hidden md:flex items-center space-x-8 absolute left-1/2 translate-x-[calc(-50%-5px)] h-full">
                        {NAV_LINKS.map((link) => {
                            const isActive = location.pathname === link.href;
                            return (
                                <Link
                                    key={link.name}
                                    to={link.href}
                                    aria-current={isActive ? 'page' : undefined}
                                    onClick={link.href === '/' ? handleHomeClick : undefined}
                                    className="text-sm font-medium transition-colors relative text-slate-600 hover:text-aether-500 dark:text-slate-300 dark:hover:text-aether-400 aria-[current=page]:text-aether-600 dark:aria-[current=page]:text-aether-400"
                                >
                                    {link.name}
                                    {isActive && (
                                        <motion.div
                                            layoutId="navbar-indicator"
                                            className="absolute -bottom-[21px] left-0 right-0 h-0.5 bg-aether-500 dark:bg-aether-400 rounded-t-full"
                                            initial={false}
                                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                        />
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="flex items-center gap-2 sm:gap-3">
                        {/* Desktop Actions */}
                        <div className="hidden md:flex items-center gap-3">
                            <AnimatePresence initial={false}>
                                {showHeaderSearch && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -6, scale: 0.98 }}
                                        transition={{ duration: 0.18, ease: 'easeOut' }}
                                        className="relative hidden lg:flex items-center"
                                    >
                                        <search className="relative flex items-center">
                                            <Search aria-hidden="true" className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
                                            <input
                                                ref={desktopSearchRef}
                                                id="header-search-input"
                                                name="q"
                                                type="search"
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                placeholder="Search plugins…"
                                                aria-label="Search plugins"
                                                autoComplete="off"
                                                spellCheck={false}
                                                className="search-input-clean w-44 lg:w-56 xl:w-64 pl-9 pr-8 py-2 text-sm rounded-full bg-white/80 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-aether-500 focus:border-transparent shadow-sm transition-colors"
                                            />
                                            {searchTerm && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSearchTerm('');
                                                        desktopSearchRef.current?.focus();
                                                    }}
                                                    aria-label="Clear search"
                                                    title="Clear search"
                                                    className="absolute right-2 inline-flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                                >
                                                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </search>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Tablet sticky search toggle (md..lg) */}
                            {showHeaderSearch && (
                                <button
                                    type="button"
                                    onClick={() => setIsMobileSearchOpen((prev) => !prev)}
                                    className="inline-flex lg:hidden p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 transition-colors focus:outline-hidden focus:ring-2 focus:ring-aether-500 cursor-pointer"
                                    aria-label={isMobileSearchOpen ? 'Close search' : 'Search plugins'}
                                    aria-expanded={isMobileSearchOpen}
                                    aria-controls="sticky-mobile-search"
                                >
                                    <Search aria-hidden="true" className="h-5 w-5" />
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={toggleTheme}
                                className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 transition-colors focus:outline-hidden focus:ring-2 focus:ring-aether-500 cursor-pointer"
                                aria-label={themeLabel}
                            >
                                {isDark ? <Sun aria-hidden="true" className="h-5 w-5" /> : <Moon aria-hidden="true" className="h-5 w-5" />}
                            </button>
                            <a
                                href="https://github.com/Aetherfeed/aetherfeed.github.io"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-white dark:text-slate-900 rounded-full hover:bg-aether-600 dark:hover:bg-aether-200 transition-colors flex items-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path></svg>
                                <span>GitHub</span>
                            </a>
                        </div>

                        {/* Mobile Actions */}
                        <div className="flex md:hidden items-center gap-2">
                            {showHeaderSearch && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsMenuOpen(false);
                                        setIsMobileSearchOpen((prev) => !prev);
                                    }}
                                    className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 transition-colors focus:outline-hidden focus:ring-2 focus:ring-aether-500 cursor-pointer"
                                    aria-label={isMobileSearchOpen ? 'Close search' : 'Search plugins'}
                                    aria-expanded={isMobileSearchOpen}
                                    aria-controls="sticky-mobile-search"
                                >
                                    <Search aria-hidden="true" className="h-5 w-5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={toggleTheme}
                                className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 transition-colors focus:outline-hidden focus:ring-2 focus:ring-aether-500 cursor-pointer"
                                aria-label={themeLabel}
                            >
                                {isDark ? <Sun aria-hidden="true" className="h-5 w-5" /> : <Moon aria-hidden="true" className="h-5 w-5" />}
                            </button>
                            <button
                                ref={menuButtonRef}
                                type="button"
                                onClick={() => {
                                    setIsMobileSearchOpen(false);
                                    setIsMenuOpen((prev) => !prev);
                                }}
                                className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 focus:outline-hidden focus:ring-2 focus:ring-aether-500 cursor-pointer"
                                aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                                aria-expanded={isMenuOpen}
                                aria-controls="mobile-navigation"
                            >
                                {isMenuOpen ? <X aria-hidden="true" className="h-6 w-6" /> : <Menu aria-hidden="true" className="h-6 w-6" />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile & Tablet Sticky Search Bar */}
            <AnimatePresence initial={false}>
                {isMobileSearchOpen && showHeaderSearch && (
                    <motion.div
                        id="sticky-mobile-search"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="lg:hidden relative z-10 overflow-hidden bg-white/95 dark:bg-void-950/95 backdrop-blur-lg border-b border-slate-200 dark:border-slate-800"
                    >
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5">
                            <search className="relative flex items-center">
                                <Search aria-hidden="true" className="absolute left-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
                                <input
                                    ref={mobileSearchRef}
                                    name="q"
                                    type="search"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Search plugins…"
                                    aria-label="Search plugins"
                                    autoComplete="off"
                                    spellCheck={false}
                                    className="search-input-clean w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-aether-500 focus:border-transparent"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchTerm('');
                                            mobileSearchRef.current?.focus();
                                        }}
                                        aria-label="Clear search"
                                        className="absolute right-2 inline-flex items-center justify-center min-w-8 min-h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                    >
                                        <X aria-hidden="true" className="h-4 w-4" />
                                    </button>
                                )}
                            </search>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Mobile Menu */}
            <motion.div
                id="mobile-navigation"
                inert={!isMenuOpen}
                initial={false}
                animate={isMenuOpen ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
                className="md:hidden relative z-10 overflow-hidden bg-white dark:bg-void-950 border-b border-slate-200 dark:border-slate-800"
            >
                <nav aria-label="Mobile" className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
                    {NAV_LINKS.map((link) => {
                        const isActive = location.pathname === link.href;
                        return (
                            <Link
                                key={link.name}
                                to={link.href}
                                aria-current={isActive ? 'page' : undefined}
                                className="block px-3 py-2 rounded-md text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 hover:text-aether-500 aria-[current=page]:text-aether-600 dark:aria-[current=page]:text-aether-400 aria-[current=page]:bg-aether-50 dark:aria-[current=page]:bg-aether-900/20 aria-[current=page]:font-semibold"
                                onClick={link.href === '/' ? handleHomeClick : () => setIsMenuOpen(false)}
                            >
                                {link.name}
                            </Link>
                        );
                    })}
                    <a
                        href="https://github.com/Aetherfeed/aetherfeed.github.io"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full mt-4 px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-white dark:text-slate-900 rounded-full hover:bg-aether-600 transition-colors flex items-center justify-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path></svg>
                        <span>GitHub</span>
                    </a>
                </nav>
            </motion.div>
        </header>
    );
};

export default Header;
