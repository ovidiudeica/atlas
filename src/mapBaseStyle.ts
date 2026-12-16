import type { StyleSpecification } from 'maplibre-gl';

export const mapBaseStyle: StyleSpecification = {
  version:8,
  sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,attribution:'© OpenStreetMap contributors'}},
  layers:[
    {id:'backdrop',type:'background',paint:{'background-color':'#f1f5ef'}},
    {id:'basemap',type:'raster',source:'osm',paint:{'raster-opacity':0.85}}
  ]
};
