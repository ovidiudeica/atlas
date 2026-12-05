import type {GeodataSourceEntry,GeodataSourceFeature} from './historicalGeodata.mjs';
import type {Rohgis1930Catalog,Rohgis1930Version} from './historicalRohgis1930.mjs';
import type {TemporalQuery} from './atlasTemporal.mjs';
export interface Approximation1926 {proposalId:string;entityId:string;sourceVersionId:string;geometryId:string;wkbSha256:string;sourceSha256:string;sourceFid:string;name:string;reasonRo:string;reasonEn:string;sourceYear:1930;perspectiveYear:1926;validFrom:null;validTo:null;boundaryCertified:false;existence1926:'NOT_CERTIFIED';membership1926:'NOT_CERTIFIED';publication:'NOT_AUTHORIZED'}
export interface ApproximationRecord {version:Rohgis1930Version;entry:GeodataSourceEntry}
export interface Rec30Fact {id:string;subject:string;countyEntityId:string;countyLabel:string;plasa:string;observedOn:string;population:number;printedPage:string;pdfPage:string;row:string;sourceNote:string;nonAdditive:true;publication:'NOT_AUTHORIZED'}
export function approximate1926Entries(catalog:Rohgis1930Catalog|null):ApproximationRecord[];
export function loadApproximate1926Feature(catalog:Rohgis1930Catalog,record:ApproximationRecord,base:string):Promise<GeodataSourceFeature>;
export function rec30AtTime(time:TemporalQuery):Rec30Fact[];
