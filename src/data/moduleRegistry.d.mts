export type LegacyModuleId = 'administrative' | 'historical' | 'communities' | 'regions' | 'ethnographic' | 'reform';
export type AtlasModuleId = Exclude<LegacyModuleId, 'ethnographic'>;
export type TargetModuleId = AtlasModuleId;
export interface ModuleDefinition {
  readonly id: LegacyModuleId;
  readonly symbol: string;
  readonly en: string;
  readonly ro: string;
}
export interface TargetModuleDefinition extends ModuleDefinition {
  readonly id: TargetModuleId;
  readonly shortEn: string;
  readonly shortRo: string;
}
export const LEGACY_MODULES: readonly ModuleDefinition[];
export const MODULE_KEYS: readonly AtlasModuleId[];
export const TARGET_MODULES: readonly TargetModuleDefinition[];
export const TARGET_MODULE_KEYS: readonly TargetModuleId[];
export function targetModuleId(id: string): TargetModuleId | null;
