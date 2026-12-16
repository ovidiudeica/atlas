import { useEffect, type RefObject } from 'react';

export function useToolsDialogFocus(
  toolsOpen: boolean,
  toolsOpenerRef: RefObject<HTMLButtonElement | null>,
  toolsDialogRef: RefObject<HTMLElement | null>,
  hadToolsOpenRef: RefObject<boolean>
): void {
  useEffect(()=>{
    const wasOpen=hadToolsOpenRef.current;
    hadToolsOpenRef.current=toolsOpen;
    if(!toolsOpen){
      if(wasOpen)toolsOpenerRef.current?.focus();
      return;
    }
    const dialog=toolsDialogRef.current;
    dialog?.querySelector<HTMLButtonElement>('.atlas-tools-close')?.focus();
    const onTab=(event:KeyboardEvent)=>{
      if(event.key!=='Tab'||event.defaultPrevented||window.innerWidth>700||!dialog)return;
      const controls=Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )).filter(el=>el.getClientRects().length>0);
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1],active=document.activeElement;
      if(event.shiftKey&&(active===first||!dialog.contains(active))){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&(active===last||!dialog.contains(active))){
        event.preventDefault();first.focus();
      }
    };
    document.addEventListener('keydown',onTab);
    return ()=>document.removeEventListener('keydown',onTab);
  },[toolsOpen]);
}
