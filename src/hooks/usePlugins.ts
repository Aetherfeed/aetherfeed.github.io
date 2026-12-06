import { useState, useEffect } from 'react';
import { loadCatalog } from '../utils/catalogLoader';
import type { ProcessedPlugin } from '../utils/pluginProcessor';

export interface Plugin {
    Name: string;
    Description: string;
    Author: string;
    InternalName: string;
    AssemblyVersion?: string;
    RepoUrl?: string;
    LastUpdate: number;
    DalamudApiLevel?: number | string;
    IconUrl?: string;
    is_closed_source?: boolean;
    is_ai_attributed?: boolean;
    lang?: string[];
    _apiLevel?: number;
}

export interface Repo {
    repo_name: string;
    repo_url: string;
    repo_developer_name?: string;
    repo_source_url?: string;
    repo_discord_url?: string;
    plugins: Plugin[];
}

export const usePlugins = () => {
    const [plugins, setPlugins] = useState<ProcessedPlugin[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [allApiLevels, setAllApiLevels] = useState<number[]>([]);
    const [currentApiLevel, setCurrentApiLevel] = useState(0);
    const [updatedAt, setUpdatedAt] = useState<number | null>(null);
    const [availableLanguages, setAvailableLanguages] = useState<string[]>([]);

    useEffect(() => {
        let active = true;

        loadCatalog()
            .then((catalog) => {
                if (!active) return;
                setPlugins(catalog.plugins);
                setAllApiLevels(catalog.allApiLevels);
                setCurrentApiLevel(catalog.currentApiLevel);
                setUpdatedAt(catalog.updatedAt);
                setAvailableLanguages(catalog.availableLanguages);
            })
            .catch((err) => {
                if (!active) return;
                setError(err instanceof Error ? err.message : 'An unknown error occurred');
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    return { plugins, loading, error, allApiLevels, currentApiLevel, updatedAt, availableLanguages };
};
