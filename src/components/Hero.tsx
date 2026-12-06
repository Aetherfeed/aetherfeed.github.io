import React, { useRef } from 'react';
import { motion } from 'motion/react';
import { Search, X } from 'lucide-react';

interface HeroProps {
    searchTerm: string;
    setSearchTerm: (term: string) => void;
}

const Hero: React.FC<HeroProps> = ({ searchTerm, setSearchTerm }) => {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <section className="relative pt-10 pb-4 md:pt-14 md:pb-6 overflow-hidden">
            <div className="relative z-10 max-w-3xl mx-auto px-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                >
                    <div className="text-center mb-8">
                        <h1 className="text-3xl md:text-4xl font-display font-bold text-slate-900 dark:text-white">
                            Discover <span className="text-transparent bg-clip-text bg-linear-to-r from-aether-500 to-purple-600">Dalamud</span> Plugins
                        </h1>
                        <p className="mt-4 text-slate-500 dark:text-slate-400 text-sm md:text-base max-w-2xl mx-auto text-pretty">
                            Browse, search, and discover plugins for Final Fantasy XIV.
                        </p>
                    </div>

                    {/* Search Interface */}
                    <search
                        id="hero-search"
                        className="block max-w-xl mx-auto bg-white dark:bg-slate-800/50 p-2 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 backdrop-blur-xs focus-within:ring-2 focus-within:ring-aether-500 focus-within:border-transparent transition-shadow"
                    >
                        <div className="relative flex items-center">
                            <Search aria-hidden="true" className="absolute left-4 w-5 h-5 text-slate-400 pointer-events-none" />
                            <input
                                ref={inputRef}
                                id="hero-search-input"
                                name="q"
                                type="search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search plugins by name, author, or description…"
                                aria-label="Search plugins"
                                autoComplete="off"
                                spellCheck={false}
                                className="search-input-clean w-full pl-12 pr-12 py-3 bg-transparent border-none focus:ring-0 text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 text-sm md:text-base focus:outline-hidden"
                            />
                            {searchTerm ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm('');
                                        inputRef.current?.focus();
                                    }}
                                    aria-label="Clear search"
                                    title="Clear search"
                                    className="absolute right-2 inline-flex items-center justify-center min-w-8 min-h-8 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
                                >
                                    <X aria-hidden="true" className="w-4 h-4" />
                                </button>
                            ) : (
                                <kbd
                                    aria-hidden="true"
                                    className="pointer-events-none hidden sm:inline-flex items-center justify-center absolute right-3.5 px-2 py-0.5 text-[11px] font-mono font-medium text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                                >
                                    /
                                </kbd>
                            )}
                        </div>
                    </search>
                </motion.div>
            </div>
        </section>
    );
};

export default Hero;
