import type { HistoricalGeodataSelection } from './components/HistoricalGeodataBrowser';
import type { AtlasModuleId } from './data/moduleRegistry.mjs';
import { DEFAULT_TEMPORAL_QUERY, type TemporalQuery } from './data/atlasTemporal.mjs';

type HistoricalLocalReset = {
  historicalGeodataSelection: HistoricalGeodataSelection | null;
  selectedModule: AtlasModuleId | null;
  selected: string | null;
  drawer: 'tree' | 'detail' | null;
  setHistoryQuery: (value: '') => void;
  setHistoryOpened: (value: Set<string>) => void;
  setHistoryGeometryError: (value: null) => void;
  setHistoricalChoice: (value: null) => void;
  setSelectedModule: (value: 'administrative' | null) => void;
  setDetailPanelOpen: (value: false) => void;
  setDrawer: (value: null) => void;
  setHistoricalGeodataSelection: (value: null) => void;
  setHistoryVisible: (value: Record<string, never>) => void;
  setExploratoryEnabled: (value: false) => void;
  setHistoryTime: (value: TemporalQuery) => void;
  setHistoryFilterActive: (value: false) => void;
  setHistoryResetEpoch: (update: (epoch: number) => number) => void;
};

export function resetHistoricalLocalState({
  historicalGeodataSelection, selectedModule, selected, drawer,
  setHistoryQuery, setHistoryOpened, setHistoryGeometryError, setHistoricalChoice,
  setSelectedModule, setDetailPanelOpen, setDrawer, setHistoricalGeodataSelection,
  setHistoryVisible, setExploratoryEnabled, setHistoryTime, setHistoryFilterActive, setHistoryResetEpoch
}: HistoricalLocalReset): void {
  setHistoryQuery('');
  setHistoryOpened(new Set());
  setHistoryGeometryError(null);
  setHistoricalChoice(null);
  if(historicalGeodataSelection && selectedModule==='historical'){
    setSelectedModule(selected?'administrative':null);
    setDetailPanelOpen(false);
    if(drawer==='detail')setDrawer(null);
  }
  setHistoricalGeodataSelection(null);
  setHistoryVisible({});
  setExploratoryEnabled(false);
  setHistoryTime(DEFAULT_TEMPORAL_QUERY);
  setHistoryFilterActive(false);
  setHistoryResetEpoch(x=>x+1);
}
