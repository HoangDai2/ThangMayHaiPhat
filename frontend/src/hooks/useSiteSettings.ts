"use client";

import useSWR from 'swr';
import api from '../lib/api';

interface SiteSettings {
  drawing_tool_enabled: boolean;
}

const fetcher = async (url: string): Promise<SiteSettings> => {
  const res = await api.get<SiteSettings>(url);
  return res.data;
};

export function useSiteSettings() {
  const { data, error, isLoading, mutate } = useSWR<SiteSettings>('/public/settings', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10000,
    shouldRetryOnError: false,
  });

  return {
    drawingToolEnabled: data?.drawing_tool_enabled ?? false,
    isLoading,
    error,
    mutate,
  };
}
