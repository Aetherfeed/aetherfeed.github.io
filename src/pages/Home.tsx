import React, { useState, useMemo, useEffect, useRef, useCallback, useDeferredValue } from 'react';
import Hero from '../components/Hero';
import WarningBanner from '../components/WarningBanner';
import AiNoticeBanner from '../components/AiNoticeBanner';
import PluginCard from '../components/PluginCard';
import Skeleton from '../components/Skeleton';
import { usePlugins } from '../hooks/usePlugins';
import { normalizeForSearch } from '../utils/pluginProcessor';
import { formatDate } from '../utils/formatDate';
import { Languages, SortAsc, SortDesc } from 'lucide-react';
import MultiSelect, { type MultiSelectOption } from '../components/MultiSelect';
import Select from '../components/Select';
import { useLocation, useOutletContext, useSearchParams } from 'react-router-dom';

const CHINESE_REGEX = /[\u4e00-\u9fff]/i;
const JAPANESE_REGEX = /[\u3040-\u30ff\u31f0-\u31ff\u3400-\u4dbf]/i;
const KOREAN_REGEX = /[\u1100-\u11ff\uac00-\ud7af]/i;
const TEXT_COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const LANGUAGE_NAMES =
    typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
        ? new Intl.DisplayNames(['en'], { type: 'language' })
        : null;
const LANGUAGE_FALLBACK_LABELS: Record<string, string> = {
    en: 'English',
    zh: 'Chinese',
    ja: 'Japanese',
    ko: 'Korean',
    fr: 'French',
    de: 'German',
    ru: 'Russian',
    es: 'Spanish',
    pt: 'Portuguese',
    it: 'Italian',
    pl: 'Polish',
    tr: 'Turkish',
    th: 'Thai',
    vi: 'Vietnamese',
    nl: 'Dutch',
    id: 'Indonesian',
};

const formatLanguageName = (code: string): string => {
    const lower = code.toLowerCase();
    if (LANGUAGE_FALLBACK_LABELS[lower]) return LANGUAGE_FALLBACK_LABELS[lower];
    try {
        return LANGUAGE_NAMES?.of(lower) ?? lower.toUpperCase();
    } catch {
        return lower.toUpperCase();
    }
};

const LEGACY_LANGUAGE_FILTER_KEYS = new Set(['latin_only', 'english_only']);

const SORT_OPTIONS: { label: string; value: 'updated' | 'name' | 'author' }[] = [
    { label: 'Last Updated', value: 'updated' },
    { label: 'Name', value: 'name' },
    { label: 'Author', value: 'author' }
];

const readStorage = (key: string): string | null => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};

const writeStorage = (key: string, value: string): void => {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Ignore storage access errors
    }
};

const getGridColumns = () => {
    if (typeof window === 'undefined') return 1;
    if (window.matchMedia('(min-width: 1536px)').matches) return 3;
    if (window.matchMedia('(min-width: 768px)').matches) return 2;
    return 1;
};

const Home: React.FC = () => {
    const { searchTerm, setSearchTerm } = useOutletContext<{
        searchTerm: string;
        setSearchTerm: (term: string) => void;
    }>();
    const deferredSearchTerm = useDeferredValue(searchTerm);
    const { plugins, loading, error, allApiLevels, currentApiLevel, updatedAt, availableLanguages } = usePlugins();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [sortBy, setSortBy] = useState<'name' | 'updated' | 'author'>(() => {
        const fromUrl = searchParams.get('sort');
        if (fromUrl === 'name' || fromUrl === 'updated' || fromUrl === 'author') return fromUrl;
        const saved = readStorage('aetherfeed_sortBy');
        return saved === 'name' || saved === 'updated' || saved === 'author' ? saved : 'updated';
    });
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(() => {
        const fromUrl = searchParams.get('order');
        if (fromUrl === 'asc' || fromUrl === 'desc') return fromUrl;
        const saved = readStorage('aetherfeed_sortOrder');
        return saved === 'asc' || saved === 'desc' ? saved : 'desc';
    });
    const [selectedLanguages, setSelectedLanguages] = useState<string[]>(() => {
        const fromUrl = searchParams.get('lang');
        if (fromUrl !== null) {
            const trimmed = fromUrl.trim().toLowerCase();
            if (!trimmed || trimmed === 'all') return [];
            return Array.from(new Set(trimmed.split(',').map((s) => s.trim()).filter(Boolean)));
        }
        const savedLanguages = readStorage('aetherfeed_selectedLanguages');
        if (savedLanguages !== null) {
            try {
                const parsed = JSON.parse(savedLanguages);
                if (Array.isArray(parsed) && parsed.every((item): item is string => typeof item === 'string')) {
                    return parsed;
                }
            } catch {
                return ['en'];
            }
        }
        // Migrate legacy latin_only preference seamlessly: if a returning user had
        // explicitly unchecked latin_only, default to All languages ([]).
        const legacyFilters = readStorage('aetherfeed_selectedFilters');
        if (legacyFilters !== null) {
            try {
                const parsed = JSON.parse(legacyFilters);
                if (Array.isArray(parsed)) {
                    const hadEnglishOnly = parsed.some(
                        (item) => typeof item === 'string' && LEGACY_LANGUAGE_FILTER_KEYS.has(item)
                    );
                    return hadEnglishOnly ? ['en'] : [];
                }
            } catch {
                return ['en'];
            }
        }
        return ['en'];
    });
    const [selectedFilters, setSelectedFilters] = useState<(string | number)[]>(() => {
        const fromUrl = searchParams.get('filter');
        if (fromUrl !== null) {
            return fromUrl
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean)
                .filter((item) => !LEGACY_LANGUAGE_FILTER_KEYS.has(item))
                .map((item) => (/^\d+$/.test(item) ? Number(item) : item));
        }
        const saved = readStorage('aetherfeed_selectedFilters');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    return parsed.filter(
                        (item): item is string | number =>
                            (typeof item === 'number' || typeof item === 'string') &&
                            !(typeof item === 'string' && LEGACY_LANGUAGE_FILTER_KEYS.has(item))
                    );
                }
            } catch {
                return [];
            }
        }
        return [];
    });
    const [gridColumns, setGridColumns] = useState(getGridColumns);
    const [expandedRows, setExpandedRows] = useState<Set<number>>(() => new Set());
    const [visibleCount, setVisibleCount] = useState(50);
    const observerTarget = useRef<HTMLDivElement>(null);
    const buildTimeText = useMemo(
        () => formatDate(updatedAt ? updatedAt * 1000 : new Date(__BUILD_TIME__).getTime()),
        [updatedAt]
    );

    useEffect(() => {
        document.title = 'Aetherfeed - FFXIV Dalamud Plugin Feed';
    }, []);

    // Persistence Effects
    useEffect(() => {
        writeStorage('aetherfeed_sortBy', sortBy);
    }, [sortBy]);

    useEffect(() => {
        writeStorage('aetherfeed_sortOrder', sortOrder);
    }, [sortOrder]);

    useEffect(() => {
        writeStorage('aetherfeed_selectedLanguages', JSON.stringify(selectedLanguages));
    }, [selectedLanguages]);

    useEffect(() => {
        writeStorage('aetherfeed_selectedFilters', JSON.stringify(selectedFilters));
    }, [selectedFilters]);

    // Keep shareable URL query params synced without cluttering default "/"
    useEffect(() => {
        const next = new URLSearchParams();
        const trimmedQ = deferredSearchTerm.trim();
        if (trimmedQ) next.set('q', trimmedQ);
        const isDefaultLang = selectedLanguages.length === 1 && selectedLanguages[0] === 'en';
        if (!isDefaultLang) {
            next.set('lang', selectedLanguages.length === 0 ? 'all' : selectedLanguages.join(','));
        }
        if (sortBy !== 'updated') next.set('sort', sortBy);
        if (sortOrder !== 'desc') next.set('order', sortOrder);
        if (selectedFilters.length > 0) {
            next.set('filter', selectedFilters.map(String).join(','));
        }
        if (next.toString() !== searchParams.toString()) {
            setSearchParams(next, { replace: true });
        }
    }, [deferredSearchTerm, selectedLanguages, sortBy, sortOrder, selectedFilters, searchParams, setSearchParams]);

    useEffect(() => {
        const resetToken = (location.state as { resetHome?: number } | null)?.resetHome;
        if (resetToken) {
            const timeoutId = window.setTimeout(() => setSearchTerm(''), 0);
            return () => window.clearTimeout(timeoutId);
        }
        return undefined;
    }, [location.state, setSearchTerm]);

    useEffect(() => {
        const mq2xl = window.matchMedia('(min-width: 1536px)');
        const mqMd = window.matchMedia('(min-width: 768px)');
        const updateColumns = () => setGridColumns(getGridColumns());
        updateColumns();
        mq2xl.addEventListener('change', updateColumns);
        mqMd.addEventListener('change', updateColumns);
        return () => {
            mq2xl.removeEventListener('change', updateColumns);
            mqMd.removeEventListener('change', updateColumns);
        };
    }, []);

    useEffect(() => {
        setExpandedRows(new Set());
    }, [gridColumns, deferredSearchTerm, sortBy, sortOrder, selectedFilters, selectedLanguages]);

    useEffect(() => {
        setVisibleCount(50);
    }, [deferredSearchTerm, sortBy, sortOrder, selectedFilters, selectedLanguages]);

    const languageOptions = useMemo<MultiSelectOption<string>[]>(() => {
        const counts = new Map<string, number>();
        for (const plugin of plugins) {
            const langs = plugin.lang && plugin.lang.length > 0 ? plugin.lang : null;
            if (!langs) continue;
            for (const code of langs) {
                counts.set(code, (counts.get(code) ?? 0) + 1);
            }
        }

        const orderedCodes = availableLanguages.length > 0
            ? availableLanguages
            : Array.from(counts.keys()).sort((a, b) => {
                if (a === 'en') return -1;
                if (b === 'en') return 1;
                return (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b);
            });

        if (orderedCodes.length === 0) {
            return [{ label: 'English', value: 'en' }];
        }

        return orderedCodes.map((code) => ({
            label: formatLanguageName(code),
            value: code,
            badge: counts.has(code) ? counts.get(code)!.toLocaleString() : undefined,
        }));
    }, [plugins, availableLanguages]);

    const languageButtonLabel = useMemo(() => {
        if (selectedLanguages.length === 0) return 'All languages';
        if (selectedLanguages.length === 1) return formatLanguageName(selectedLanguages[0]);
        return `${selectedLanguages.length} languages`;
    }, [selectedLanguages]);

    const filterOptions = useMemo<MultiSelectOption<string | number>[]>(() => {
        const options: MultiSelectOption<string | number>[] = [
            {
                label: 'Hide likely AI-written plugins',
                value: 'hide_ai',
                group: 'Preferences',
                tooltip:
                    'Hides plugins flagged for AI use in author credits, commits, contributors, or repository files'
            },
            {
                label: 'Hide plugin icons',
                value: 'hide_icons',
                group: 'Preferences',
                tooltip: 'Prevents remote plugin icons from loading'
            },
            ...allApiLevels.map(level => ({
                label: `API ${level}`,
                value: level,
                group: 'API Level'
            })),
        ];
        return options;
    }, [allApiLevels]);

    const filteredPlugins = useMemo(() => {
        const normalizedTerm = normalizeForSearch(deferredSearchTerm);
        const apiFilterSet = new Set(
            selectedFilters.filter((f): f is number => typeof f === 'number')
        );
        const languageFilterSet = new Set(selectedLanguages);
        const isHidingAi = selectedFilters.includes('hide_ai');

        const result = plugins.filter((plugin) => {
            if (normalizedTerm) {
                const matchesSearch =
                    plugin._searchMeta.name.includes(normalizedTerm) ||
                    plugin._searchMeta.internalName.includes(normalizedTerm) ||
                    plugin._searchMeta.description.includes(normalizedTerm) ||
                    plugin._searchMeta.author.includes(normalizedTerm) ||
                    plugin._searchMeta.repo.includes(normalizedTerm);
                if (!matchesSearch) return false;
            }

            if (apiFilterSet.size > 0) {
                if (!plugin.plugin_api_levels_array.some((level) => apiFilterSet.has(level))) {
                    return false;
                }
            }

            if (languageFilterSet.size > 0) {
                if (plugin.lang && plugin.lang.length > 0) {
                    if (!plugin.lang.some((code) => languageFilterSet.has(code))) {
                        return false;
                    }
                } else if (languageFilterSet.has('en')) {
                    const name = plugin.Name || plugin.InternalName || '';
                    const desc = plugin.Description || '';
                    if (
                        CHINESE_REGEX.test(name) ||
                        CHINESE_REGEX.test(desc) ||
                        JAPANESE_REGEX.test(name) ||
                        JAPANESE_REGEX.test(desc) ||
                        KOREAN_REGEX.test(name) ||
                        KOREAN_REGEX.test(desc)
                    ) {
                        return false;
                    }
                } else {
                    return false;
                }
            }

            if (isHidingAi && plugin.is_ai_attributed) {
                return false;
            }

            return true;
        });

        result.sort((a, b) => {
            let comparison = 0;
            switch (sortBy) {
                case 'name':
                    comparison = TEXT_COLLATOR.compare(a.Name || '', b.Name || '');
                    break;
                case 'author':
                    comparison = TEXT_COLLATOR.compare(a.Author || '', b.Author || '');
                    break;
                case 'updated':
                default:
                    comparison = (a.plugin_last_updated_max_ts || 0) - (b.plugin_last_updated_max_ts || 0);
            }
            return sortOrder === 'asc' ? comparison : -comparison;
        });

        return result;
    }, [plugins, deferredSearchTerm, sortBy, sortOrder, selectedFilters, selectedLanguages]);

    const toggleRowExpanded = useCallback((rowIndex: number) => {
        setExpandedRows((prev) => {
            const next = new Set(prev);
            if (next.has(rowIndex)) {
                next.delete(rowIndex);
            } else {
                next.add(rowIndex);
            }
            return next;
        });
    }, []);

    const handleAuthorClick = useCallback((author: string) => {
        const clean = author.trim();
        if (!clean) return;
        setSearchTerm(clean);
        const anchor = document.getElementById('feed-anchor');
        if (anchor && anchor.getBoundingClientRect().top < 0) {
            const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            anchor.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
        }
    }, [setSearchTerm]);

    const displayPlugins = filteredPlugins.slice(0, visibleCount);
    const hasMore = visibleCount < filteredPlugins.length;
    const showPluginIcons = !selectedFilters.includes('hide_icons');

    useEffect(() => {
        if (!hasMore) return undefined;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    setVisibleCount((prev) => Math.min(prev + 50, filteredPlugins.length));
                }
            },
            { threshold: 0.1, rootMargin: '200px' }
        );

        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }

        return () => observer.disconnect();
    }, [hasMore, filteredPlugins.length]);

    const sortOrderLabel = sortBy === 'updated'
        ? (sortOrder === 'asc' ? 'Oldest first' : 'Newest first')
        : (sortOrder === 'asc' ? 'A to Z' : 'Z to A');

    return (
        <>
            <Hero searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
            <WarningBanner />
            <AiNoticeBanner />

            <div id="feed-anchor" className="relative z-10 max-w-7xl 2xl:max-w-[90%] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 w-full">

                {/* Controls Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <h2 className="text-2xl sm:text-3xl font-bold font-display bg-clip-text text-transparent bg-linear-to-r from-slate-900 to-slate-600 dark:from-white dark:to-slate-400">
                            Plugin Feed
                        </h2>
                        <span className="px-3 py-1 rounded-full bg-aether-100 text-aether-700 dark:bg-aether-900/30 dark:text-aether-300 text-xs font-medium tabular-nums border border-aether-200 dark:border-aether-700/50">
                            {filteredPlugins.length.toLocaleString()} Available
                        </span>
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700/50">
                            <span className="relative flex h-2 w-2" aria-hidden="true">
                                <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                            </span>
                            Updated {buildTimeText}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        {/* Sort Control */}
                        <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-shadow focus-within:ring-2 focus-within:ring-aether-500 focus-within:border-transparent">
                            <Select
                                label="Sort plugins by"
                                options={SORT_OPTIONS}
                                selected={sortBy}
                                onChange={(value) => {
                                    setSortBy(value);
                                    if (value === 'updated') setSortOrder('desc');
                                    else setSortOrder('asc');
                                }}
                            />
                            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true"></div>
                            <button
                                type="button"
                                onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                                className="px-3 py-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors rounded-r-xl"
                                aria-label={`Sort order: ${sortOrderLabel}`}
                                title={sortOrderLabel}
                            >
                                {sortOrder === 'asc' ? <SortAsc aria-hidden="true" className="h-4 w-4" /> : <SortDesc aria-hidden="true" className="h-4 w-4" />}
                            </button>
                        </div>

                        {/* Language Filter Control */}
                        <MultiSelect
                            options={languageOptions}
                            selected={selectedLanguages}
                            onChange={setSelectedLanguages}
                            label="Languages"
                            buttonLabel={languageButtonLabel}
                            ariaLabel={`Filter by language: ${languageButtonLabel}`}
                            icon={<Languages aria-hidden="true" className="h-4 w-4 text-slate-400" />}
                            clearLabel="Show all languages"
                            panelWidthClass="w-56"
                        />

                        {/* Unified Filter Control */}
                        <MultiSelect
                            options={filterOptions}
                            selected={selectedFilters}
                            onChange={setSelectedFilters}
                            label="Filter"
                        />
                    </div>
                </div>

                {error && (
                    <div role="alert" className="p-8 text-center text-red-500 bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-200 dark:border-red-800 mb-8">
                        Error loading plugins: {error}
                    </div>
                )}

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="h-[400px] rounded-3xl overflow-hidden bg-white/60 dark:bg-slate-900/40 backdrop-blur-md border border-white/20 dark:border-slate-700/50 p-6">
                                <Skeleton height="2rem" width="60%" className="mb-4" />
                                <Skeleton height="1rem" width="40%" className="mb-8" />
                                <Skeleton height="6rem" className="mb-6" />
                                <div className="flex gap-2 mt-auto">
                                    <Skeleton height="2.5rem" width="50%" />
                                    <Skeleton height="2.5rem" width="50%" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6">
                            {displayPlugins.map((plugin, index) => {
                                const rowIndex = Math.floor(index / gridColumns);
                                const isRowExpanded = expandedRows.has(rowIndex);
                                return (
                                    <PluginCard
                                        key={`${plugin._repo.repo_url}-${plugin.InternalName}`}
                                        plugin={plugin}
                                        maxApiLevel={currentApiLevel || allApiLevels[0]}
                                        showIcon={showPluginIcons}
                                        isDescriptionExpanded={isRowExpanded}
                                        rowIndex={rowIndex}
                                        onToggleDescription={toggleRowExpanded}
                                        onAuthorClick={handleAuthorClick}
                                        deferRendering={index >= gridColumns * 2}
                                    />
                                );
                            })}
                        </div>

                        {/* Infinite Scroll Sentinel */}
                        {hasMore && (
                            <div ref={observerTarget} className="h-20 w-full flex items-center justify-center mt-8 text-sm text-slate-500 dark:text-slate-400">
                                <progress aria-label="Loading more plugins" className="loading-spinner" />
                                <span className="ml-3">Loading more plugins…</span>
                            </div>
                        )}

                        {displayPlugins.length === 0 && !loading && (
                            <div className="text-center py-24">
                                <p className="text-xl text-slate-500 dark:text-slate-400">
                                    {searchTerm.trim()
                                        ? `No plugins found matching "${searchTerm}"`
                                        : 'No plugins match the selected filters.'}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm('');
                                        setSelectedFilters([]);
                                        setSelectedLanguages([]);
                                    }}
                                    className="mt-4 text-aether-500 hover:underline"
                                >
                                    Clear filters
                                </button>
                            </div>
                        )}

                        {!searchTerm && filteredPlugins.length > 50 && !hasMore && (
                            <div className="mt-12 text-center">
                                <p className="text-slate-500 dark:text-slate-400 mb-4">Showing all {filteredPlugins.length} plugins</p>
                                <p className="text-sm text-slate-400 dark:text-slate-500">Use the search bar to find specific plugins</p>
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    );
};

export default Home;
