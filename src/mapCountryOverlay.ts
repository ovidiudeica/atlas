import type { FillLayerSpecification, GeoJSONSourceSpecification, LineLayerSpecification } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { REFERENCE_STYLE, administrativeStyle, statisticalStyle } from './data/cartographicStyle.mjs';

export const mapCountryOverlay = {
  borders: (data: FeatureCollection): GeoJSONSourceSpecification => ({type:'geojson',data:data}),
  countryFill: (): FillLayerSpecification => ({id:'country-fill',type:'fill',source:'borders',
        paint:{'fill-color':'#ffffff','fill-opacity':0},filter:['in',['get','id'],['literal',['ro','md']]]}),
  countryOutline: (): LineLayerSpecification => ({id:'country-outline',type:'line',source:'borders',
        paint:{'line-color':REFERENCE_STYLE.color,'line-width':REFERENCE_STYLE.width},
        filter:['in',['get','id'],['literal',['ro','md']]]}),
  countryAdminOutline: (): LineLayerSpecification => ({id:'country-admin-outline',type:'line',source:'borders',
        paint:{'line-color':administrativeStyle(2).color,'line-width':administrativeStyle(2).width},
        filter:['in',['get','id'],['literal',[]]]}),
  countryStatOutline: (): LineLayerSpecification => ({id:'country-stat-outline',type:'line',source:'borders',
        paint:{'line-color':statisticalStyle('NUTS_MOLDOVA',1).color,
          'line-width':statisticalStyle('NUTS_MOLDOVA',1).width,'line-dasharray':[3,2]},
        filter:['in',['get','id'],['literal',[]]]}),
  countryHighlight: (): LineLayerSpecification => ({id:'country-highlight',type:'line',source:'borders',paint:{'line-color':'#e6a636','line-width':3.8},filter:['==',['get','id'],'__none__']}),
};
