type GlobalComparisonReset = {
  setCompareSlots: (slots: [null, null]) => void;
  setCompareShown: (shown: true) => void;
  setCompareOpacity: (opacity: 0.25) => void;
};

export function resetGlobalComparisonState({
  setCompareSlots, setCompareShown, setCompareOpacity
}: GlobalComparisonReset): void {
  setCompareSlots([null, null]);
  setCompareShown(true);
  setCompareOpacity(0.25);
}
