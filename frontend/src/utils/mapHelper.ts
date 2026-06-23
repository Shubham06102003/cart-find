export function generateMapHtml(vendors: any[], userLat: number, userLng: number): string {
  const vendorJson = JSON.stringify(vendors.map(v => ({
    vendor_id: v.vendor_id, name: v.name, latitude: v.latitude,
    longitude: v.longitude, rating: v.rating, total_reviews: v.total_reviews,
    distance_km: v.distance_km, is_promoted: v.is_promoted,
  })));
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>*{margin:0;padding:0}body{overflow:hidden}#map{width:100vw;height:100vh}
.popup-name{font-weight:700;font-size:14px;color:#1C1917}
.popup-info{font-size:12px;color:#57534E;margin-top:2px}
.promoted{color:#F59E0B;font-weight:700;font-size:11px}</style>
</head><body><div id="map"></div><script>
var map=L.map('map',{zoomControl:false}).setView([${userLat},${userLng}],14);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'OSM'}).addTo(map);
L.circleMarker([${userLat},${userLng}],{radius:8,fillColor:'#4285F4',color:'#fff',weight:3,fillOpacity:1}).addTo(map).bindPopup('<b>You are here</b>');
var vendors=${vendorJson};
vendors.forEach(function(v){
var color=v.is_promoted?'#F59E0B':'#E76F51';
var icon=L.divIcon({className:'',html:'<div style="width:40px;height:40px;border-radius:50%;border:3px solid '+color+';background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 2px 8px rgba(0,0,0,0.2)">\\uD83C\\uDF5C</div>',iconSize:[40,40],iconAnchor:[20,20]});
var m=L.marker([v.latitude,v.longitude],{icon:icon}).addTo(map);
m.bindPopup('<div class="popup-name">'+v.name+'</div>'+(v.is_promoted?'<div class="promoted">\\u2B50 Promoted</div>':'')+'<div class="popup-info">\\u2B50 '+(v.rating||0).toFixed(1)+' ('+( v.total_reviews||0)+' reviews)</div>'+(v.distance_km!==undefined?'<div class="popup-info">\\uD83D\\uDCCD '+v.distance_km+' km</div>':''));
m.on('click',function(){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'vendor_tap',vendor_id:v.vendor_id}));window.parent&&window.parent.postMessage(JSON.stringify({type:'vendor_tap',vendor_id:v.vendor_id}),'*')});
});
</script></body></html>`;
}
