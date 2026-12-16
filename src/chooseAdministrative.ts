type AdministrativeChooseSetters = {
  setToolsOpen: (open: boolean) => void;
  setToolSection: (section: null) => void;
  setSelected: (id: string) => void;
  setSelectedModule: (module: 'administrative') => void;
  setDetailPanelOpen: (open: boolean) => void;
  setModulePanelOpen: (open: boolean) => void;
  setDrawer: (drawer: 'detail') => void;
};

export function chooseAdministrative(
  id: string,
  viewport: { readonly innerWidth: number },
  {
    setToolsOpen, setToolSection, setSelected, setSelectedModule,
    setDetailPanelOpen, setModulePanelOpen, setDrawer,
  }: AdministrativeChooseSetters,
): void {
  setToolsOpen(false);
  setToolSection(null);
  setSelected(id);setSelectedModule('administrative');setDetailPanelOpen(true);
  if(viewport.innerWidth<=700){setModulePanelOpen(false);setDrawer('detail');}
  else if(viewport.innerWidth<1100)setModulePanelOpen(false);
}
