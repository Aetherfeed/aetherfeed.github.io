import type { Repo } from '../hooks/usePlugins';
import { normalizeTimestampToMillis } from './formatDate';
import { normalizeForSearch, processPlugins, type ProcessedPlugin } from './pluginProcessor';
import type { PunishTier } from './punishTiers';

export interface CatalogV2Meta {
    updatedAt: number;
    dalamudApiLevel: number;
    apiLevels: number[];
    languages: string[];
}

export interface CatalogV2Repo {
    url: string;
    name: string;
    developer?: string;
    source?: string;
    discord?: string;
    brand?: 'punish' | 'aethertek';
    tier?: PunishTier;
}

export interface CatalogV2Plugin {
    id: string;
    name: string;
    author: string;
    description: string;
    version?: string;
    updated: number;
    api: number[];
    repo: number;
    source?: string;
    icon?: string;
    discord?: string;
    lang: string[];
    closedSource?: true;
    ai?: true;
    mirrors?: number;
}

export interface CatalogV2 {
    schema: 2;
    meta: CatalogV2Meta;
    repos: CatalogV2Repo[];
    plugins: CatalogV2Plugin[];
}

export interface LoadedCatalog {
    plugins: ProcessedPlugin[];
    allApiLevels: number[];
    currentApiLevel: number;
    updatedAt: number | null;
    availableLanguages: string[];
}

const isValidCatalogV2 = (data: unknown): data is CatalogV2 => {
    if (!data || typeof data !== 'object') return false;
    const candidate = data as Partial<CatalogV2>;
    return (
        candidate.schema === 2 &&
        typeof candidate.meta === 'object' &&
        candidate.meta !== null &&
        Array.isArray(candidate.repos) &&
        Array.isArray(candidate.plugins)
    );
};

const hydrateCatalogV2 = (catalog: CatalogV2): LoadedCatalog => {
    const repoModels: Repo[] = catalog.repos.map((r) => ({
        repo_name: r.name,
        repo_url: r.url,
        repo_developer_name: r.developer,
        repo_source_url: r.source,
        repo_discord_url: r.discord,
        plugins: [],
    }));

    const repoSearchCache: string[] = catalog.repos.map((r) => {
        const isPunish = r.brand === 'punish';
        const isAetherTek = r.brand === 'aethertek';
        const tierSearchTerm = r.tier
            ? ` punish puni.sh ${r.tier}`
            : (isPunish ? ' punish puni.sh' : '');
        return normalizeForSearch(
            r.name +
            tierSearchTerm +
            (isAetherTek ? ' aethertek aethertek.io' : '')
        );
    });

    const plugins: ProcessedPlugin[] = [];
    for (const item of catalog.plugins) {
        const rawRepo = catalog.repos[item.repo];
        const repoModel = repoModels[item.repo];
        if (!rawRepo || !repoModel) continue;

        const apiLevels = Array.isArray(item.api) ? item.api : [];
        const maxApi = apiLevels[0] ?? 0;
        const updatedMs = normalizeTimestampToMillis(item.updated || 0);
        const langs = Array.isArray(item.lang) && item.lang.length > 0 ? item.lang : ['en'];

        plugins.push({
            Name: item.name,
            Description: item.description,
            Author: item.author,
            InternalName: item.id,
            AssemblyVersion: item.version,
            RepoUrl: item.source ?? rawRepo.source,
            LastUpdate: item.updated,
            DalamudApiLevel: maxApi || undefined,
            IconUrl: item.icon,
            is_closed_source: item.closedSource,
            is_ai_attributed: item.ai,
            lang: langs,
            mirrors: item.mirrors,
            _apiLevel: maxApi,
            _maxApiLevel: maxApi,
            _repo: repoModel,
            plugin_api_levels_array: apiLevels,
            plugin_last_updated_max_ts: updatedMs,
            isPunish: rawRepo.brand === 'punish',
            isAetherTek: rawRepo.brand === 'aethertek',
            punishTier: rawRepo.tier,
            discordUrl: item.discord ?? rawRepo.discord,
            _searchMeta: {
                name: normalizeForSearch(item.name || item.id),
                internalName: normalizeForSearch(item.id),
                description: normalizeForSearch(item.description),
                author: normalizeForSearch(item.author),
                repo: repoSearchCache[item.repo],
            },
        });
    }

    const apiLevels = Array.isArray(catalog.meta.apiLevels)
        ? [...catalog.meta.apiLevels].sort((a, b) => b - a)
        : [];
    const currentApiLevel = catalog.meta.dalamudApiLevel || apiLevels[0] || 0;
    const availableLanguages = Array.isArray(catalog.meta.languages) ? catalog.meta.languages : [];
    const updatedAt = typeof catalog.meta.updatedAt === 'number' && catalog.meta.updatedAt > 0
        ? catalog.meta.updatedAt
        : null;

    return {
        plugins,
        allApiLevels: apiLevels,
        currentApiLevel,
        updatedAt,
        availableLanguages,
    };
};

const fetchLegacyCatalogV1 = async (): Promise<LoadedCatalog> => {
    const [configResponse, priorityResponse, dalamudResponse] = await Promise.all([
        fetch(`${import.meta.env.BASE_URL}data/plugins.json`),
        fetch(`${import.meta.env.BASE_URL}data/priority-repos.json`),
        fetch(`${import.meta.env.BASE_URL}data/dalamud-version.json`),
    ]);

    if (!configResponse.ok) {
        throw new Error('Failed to fetch plugins');
    }

    const repoData: Repo[] = await configResponse.json();
    let priorityUrls = new Set<string>();

    if (priorityResponse.ok) {
        const priorityData = await priorityResponse.json();
        if (Array.isArray(priorityData)) {
            priorityUrls = new Set(priorityData);
        }
    }

    let dalamudApiLevel = 0;
    if (dalamudResponse.ok) {
        const dalamudData = await dalamudResponse.json();
        if (typeof dalamudData?.apiLevel === 'number') {
            dalamudApiLevel = dalamudData.apiLevel;
        } else if (typeof dalamudData?.assemblyVersion === 'string') {
            const major = parseInt(dalamudData.assemblyVersion.split('.')[0], 10);
            if (!Number.isNaN(major)) dalamudApiLevel = major;
        } else if (typeof dalamudData?.AssemblyVersion === 'string') {
            const major = parseInt(dalamudData.AssemblyVersion.split('.')[0], 10);
            if (!Number.isNaN(major)) dalamudApiLevel = major;
        }
    }

    const { plugins, allApiLevels } = processPlugins(repoData, priorityUrls);
    const mergedLevels = [...allApiLevels];
    if (dalamudApiLevel && !mergedLevels.includes(dalamudApiLevel)) {
        mergedLevels.push(dalamudApiLevel);
    }
    mergedLevels.sort((a, b) => b - a);

    return {
        plugins,
        allApiLevels: mergedLevels,
        currentApiLevel: dalamudApiLevel || mergedLevels[0] || 0,
        updatedAt: null,
        availableLanguages: [],
    };
};

let inflightCatalogPromise: Promise<LoadedCatalog> | null = null;

const fetchCatalogInternal = async (): Promise<LoadedCatalog> => {
    try {
        const response = await fetch(`${import.meta.env.BASE_URL}data/v2/catalog.json`, {
            credentials: 'omit',
        });
        if (response.ok) {
            const data: unknown = await response.json();
            if (isValidCatalogV2(data)) {
                return hydrateCatalogV2(data);
            }
        }
    } catch {
        // Fall back to v1 payload if v2 catalog is unavailable
    }

    return fetchLegacyCatalogV1();
};

export const preloadCatalog = (): Promise<LoadedCatalog> => {
    if (!inflightCatalogPromise) {
        inflightCatalogPromise = fetchCatalogInternal().catch((err) => {
            inflightCatalogPromise = null;
            throw err;
        });
    }
    return inflightCatalogPromise;
};

export const loadCatalog = (): Promise<LoadedCatalog> => preloadCatalog();
