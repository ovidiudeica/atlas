import { useCallback, useEffect, type Dispatch, type SetStateAction } from 'react';
import { setModuleGeometry, type ModuleVisibility } from '../data/moduleReset.mjs';
import type { Territory } from '../data/territories';

export function useAdministrativeVisibilityFacade(
  moduleVisible: ModuleVisibility,
  setModuleVisible: Dispatch<SetStateAction<ModuleVisibility>>
): {visible: string[]; setVisible: (update:SetStateAction<string[]>)=>void} {
  const visible=moduleVisible.administrative;
  const setVisible=useCallback((update:SetStateAction<string[]>)=>{
    setModuleVisible(old=>setModuleGeometry(old,'administrative',
      typeof update==='function'?update(old.administrative):update));
  },[]);
  return {visible,setVisible};
}

export function useAdministrativeVisibilityPersistence(visible: string[]): void {
  useEffect(()=>{localStorage.setItem('atlas-visible-phase4',JSON.stringify(visible));},[visible]);
}

export function useAdministrativeVisibilitySanitization(
  catalog: readonly Territory[],
  setVisible: (update:SetStateAction<string[]>)=>void
): void {
  useEffect(()=>{
    if(!catalog.length)return;
    const set=new Set(catalog.map(x=>x.id));
    setVisible(old=>old.filter(id=>set.has(id)));
  },[catalog]);
}
