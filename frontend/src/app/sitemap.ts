import type { MetadataRoute } from 'next';
import { products as staticProducts } from '../data/products';
import { projects as staticProjects } from '../data/projects';

export const dynamic = 'force-dynamic';

interface ApiProduct {
  id: string;
  is_published?: boolean;
  updated_at?: string | null;
  created_at?: string | null;
}

interface ApiProject {
  id?: string;
  slug?: string;
  is_published?: boolean;
  updated_at?: string | null;
  created_at?: string | null;
}

interface ApiArticle {
  slug?: string;
  is_published?: boolean;
  published_at?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

interface ApiSiteSettings {
  drawing_tool_enabled?: boolean;
}

function getBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://thangmayhaiphat.com').replace(/\/+$/, '');
}

function getApiBaseCandidates(): string[] {
  const candidates: string[] = [];

  const backendInternal = process.env.BACKEND_INTERNAL_URL?.trim().replace(/\/+$/, '');
  if (backendInternal) {
    candidates.push(backendInternal.endsWith('/api') ? backendInternal : `${backendInternal}/api`);
  }

  const publicApi = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (publicApi && /^https?:\/\//i.test(publicApi)) {
    candidates.push(publicApi);
  }

  // Fallbacks for Docker internal network and local development
  candidates.push('http://backend-nginx/api', 'http://127.0.0.1:8000/api');

  return Array.from(new Set(candidates));
}

async function fetchJsonWithFallback<T>(
  path: string,
  candidates: string[]
): Promise<T | null> {
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}${path}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      });
      if (!res.ok) continue;
      return (await res.json()) as T;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function parseValidDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const candidates = getApiBaseCandidates();

  const [apiProducts, apiProjects, apiArticles, apiSettings] = await Promise.all([
    fetchJsonWithFallback<ApiProduct[]>('/public/products?sort_by=sort_order&sort_dir=asc', candidates),
    fetchJsonWithFallback<ApiProject[]>('/public/projects', candidates),
    fetchJsonWithFallback<ApiArticle[]>('/public/articles', candidates),
    fetchJsonWithFallback<ApiSiteSettings>('/public/settings', candidates),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/san-pham`,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/dich-vu`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/du-an`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/bai-viet`,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    ...(apiSettings?.drawing_tool_enabled
      ? [
          {
            url: `${baseUrl}/ban-ve-thang-may`,
            changeFrequency: 'monthly' as const,
            priority: 0.7,
          },
        ]
      : []),
    {
      url: `${baseUrl}/faqs`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/ve-chung-toi`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/lien-he`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/chinh-sach-bao-mat`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/dieu-khoan-su-dung`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  const publishedApiProducts = Array.isArray(apiProducts)
    ? apiProducts.filter((p) => p?.id && p.is_published !== false)
    : [];

  const productEntries: MetadataRoute.Sitemap =
    publishedApiProducts.length > 0
      ? publishedApiProducts.map((p) => ({
          url: `${baseUrl}/san-pham/${encodeURIComponent(String(p.id))}`,
          lastModified: parseValidDate(p.updated_at || p.created_at),
          changeFrequency: 'weekly',
          priority: 0.8,
        }))
      : staticProducts.map((p) => ({
          url: `${baseUrl}/san-pham/${encodeURIComponent(String(p.id))}`,
          changeFrequency: 'weekly',
          priority: 0.8,
        }));

  const publishedApiProjects = Array.isArray(apiProjects)
    ? apiProjects.filter((p) => (p?.slug || p?.id) && p.is_published !== false)
    : [];

  const projectEntries: MetadataRoute.Sitemap =
    publishedApiProjects.length > 0
      ? publishedApiProjects.map((p) => {
          const slugOrId = String(p.slug || p.id);
          return {
            url: `${baseUrl}/du-an/${encodeURIComponent(slugOrId)}`,
            lastModified: parseValidDate(p.updated_at || p.created_at),
            changeFrequency: 'monthly',
            priority: 0.7,
          };
        })
      : staticProjects.map((p) => ({
          url: `${baseUrl}/du-an/${encodeURIComponent(String(p.id))}`,
          changeFrequency: 'monthly',
          priority: 0.7,
        }));

  const publishedApiArticles = Array.isArray(apiArticles)
    ? apiArticles.filter((a) => a?.slug && a.is_published !== false)
    : [];

  const articleEntries: MetadataRoute.Sitemap = publishedApiArticles.map((a) => ({
    url: `${baseUrl}/bai-viet/${encodeURIComponent(String(a.slug))}`,
    lastModified: parseValidDate(a.updated_at || a.published_at || a.created_at),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // Deduplicate by URL while preserving order
  const seen = new Set<string>();
  return [...staticRoutes, ...productEntries, ...projectEntries, ...articleEntries].filter(
    (entry) => {
      if (seen.has(entry.url)) return false;
      seen.add(entry.url);
      return true;
    }
  );
}
