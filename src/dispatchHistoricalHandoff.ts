import type { SearchHit } from './data/unifiedHistoricalContracts.mjs';

type HistoricalHandoffDispatch = {
  setToolsOpen: (open: false) => void;
  setToolSection: (section: null) => void;
  setDetailPanelOpen: (open: false) => void;
  setModule: (module: 'historical') => void;
  setModulePanelOpen: (open: true) => void;
  setInteropHit: (hit: SearchHit) => void;
  setDrawer: (drawer: 'tree') => void;
};

export function dispatchHistoricalHandoff(hit: SearchHit, {
  setToolsOpen, setToolSection, setDetailPanelOpen, setModule,
  setModulePanelOpen, setInteropHit, setDrawer
}: HistoricalHandoffDispatch): void {
  setToolsOpen(false);
  setToolSection(null);
  setDetailPanelOpen(false);
  setModule('historical');
  setModulePanelOpen(true);
  setInteropHit(hit);
  if (window.innerWidth <= 700) setDrawer('tree');
}
