import {reviewedEventArtwork} from './event-artwork.js';

// Only verified icon paths. Never derive a URL from a title or an arbitrary feed field.
const root='https://raw.githubusercontent.com/Fernando2603/AzurLane/1ba7b3f5978db9627e1fdedb169e4277d48a671b/images/';
const skins=new Set(["101100","102332","102350","103122","107104","107160","107250","1299011","202127","202352","205160","206074","299061","302251","306040","306041","307151","399081","407040","408043","499111","699022","702131","705101","705110","705111","799020","801102","802023","802050","802051","805034","805040","805041","807023","899040","899051","901150","901151","901160","901161","905020","9701140","9701150","9702090","9705110","9707080"]);
const winter=Object.values(reviewedEventArtwork).flat().filter(s=>s.eventId==='winter-outfits-2026'||s.id==='107104');

export function eventPreviews(event,run){
  if(!run)return [];
  const items=(event.content||[]).filter(item=>item.regions?.includes(run.region)&&item.occurrenceIds?.includes(run.id));
  const previews=new Map();
  for(const item of items){
    const id=item.skinId||(item.shipId&&item.shipId+'0');
    if(skins.has(id))previews.set(root+'skin/'+id+'/icon.png',item.name);
    if(item.equipmentId==='91420')previews.set(root+'equipment/91420.png',item.name);
    if(event.id==='winter-outfits-2026'&&item.name==='New outfits'){
      for(const skin of winter)if(skins.has(skin.id))previews.set(root+'skin/'+skin.id+'/icon.png',skin.shipName+' · '+skin.name);
    }
  }
  return [...previews];
}
