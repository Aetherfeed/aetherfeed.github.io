import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const STORAGE_KEY = 'aetherfeed_ai_notice_dismissed_v1';

const readDismissed = (): boolean => {
    try {
        return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
        return false;
    }
};

const AiNoticeBanner: React.FC = () => {
    const [isVisible, setIsVisible] = useState(() => !readDismissed());

    const handleDismiss = () => {
        setIsVisible(false);
        try {
            localStorage.setItem(STORAGE_KEY, 'true');
        } catch {
            // Ignore storage access errors
        }
    };

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0, y: -12, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -12, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mb-6"
                >
                    <div className="relative overflow-hidden rounded-xl bg-violet-50/50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800/40 backdrop-blur-xs p-4 shadow-xs">
                        <div className="flex items-start gap-4">
                            <div className="p-2 bg-violet-100 dark:bg-violet-900/30 rounded-lg shrink-0">
                                <Sparkles aria-hidden="true" className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                            </div>
                            <div className="grow min-w-0 space-y-1 pt-0.5">
                                <h2 className="text-sm font-bold text-slate-900 dark:text-violet-100">
                                    About AI labels
                                </h2>
                                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed text-pretty">
                                    The AI tag on plugins is a best-effort estimate based on public repository info, not a guarantee. With how fast new plugins (including vibe-coded ones) are popping up, plenty of AI-assisted plugins won't be tagged and some tagged ones may be false positives. Plugins listed here aren't vetted, so it's always worth a quick look at the source or README before installing.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="shrink-0 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-violet-100/60 dark:hover:bg-violet-900/30 rounded-lg transition-colors cursor-pointer"
                                aria-label="Dismiss AI label notice"
                            >
                                <X aria-hidden="true" className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default AiNoticeBanner;
