import { useEffect } from 'react';
import type { Locale } from '../data/territories';

export function usePreferencePersistence(lang: Locale, title: string, simplified: boolean): void {
  useEffect(()=>{document.documentElement.lang=lang;document.title=title;localStorage.setItem('atlas-lang',lang);},[lang,title]);
  useEffect(()=>{localStorage.setItem('atlas-simple',String(simplified));},[simplified]);
}
