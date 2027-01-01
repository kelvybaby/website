import {readFileSync,statSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
import assert from 'node:assert/strict';
const root='./';
const source=file=>readFileSync(root+file,'utf8');
for(const file of ['earth.js','app.js'])new Script(source(file),{filename:file});
const {places,startCity}=runInNewContext(source('places.js')+';({places,startCity})');
assert(places.some(p=>p.city===startCity),'Unknown start city');
let total=0;
for(const p of places){
 assert(p.city && p.country && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat)<=90 && Math.abs(p.lon)<=180);
 assert(p.photos.length>0,p.city);
 for(const id of p.photos){
  assert(/^[a-z0-9_-]+$/i.test(id));
  assert(statSync(root+'photos/'+id+'.webp').size>0);
  total++;
 }
}
console.log(places.length+' cities, '+total+' photographs verified');
