import { researchFrame, portraitClasses } from './research-ships.js';
import { imageMarkup } from './media.js';

const E = value => String(value ?? '').replace(/[&<>"']/g, c => (
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
));
const RARITY_CLASS = Object.freeze({
  'Ultra Rare':'ultra-rare','Decisive':'ultra-rare',
  'Super Rare':'super-rare','Priority':'super-rare',
  'Elite':'elite','Rare':'rare','Normal':'normal'
});
export function renderShipRosterTile(ship,{badge='',local=false}={}) {
  const rarity=RARITY_CLASS[ship.rarity] || 'unknown';
  const name=ship.name || 'Unknown';
  const hull=ship.hull || 'OTHER';
  const identity=portraitClasses(ship);
  return '<button type="button" class="ship-roster-tile rarity-'+rarity+(identity?' '+identity:'')+'" '+
    'data-action="ship-details" data-ship="'+E(ship.id)+'" aria-label="View '+E(name)+' ship profile'+(badge?' · '+E(badge):'')+'">'+
    '<span class="ship-roster-name">'+E(name)+'</span>'+
    '<span class="ship-roster-portrait">'+(local?'<strong class="inventory-glyph">'+E(hull)+'</strong>':imageMarkup(ship,'ship','asset-roster-ship'))+(badge?'<span class="inventory-badge">'+E(badge)+'</span>':'')+'</span>'+
    '<span class="ship-roster-footer"><span>'+E(hull)+'</span><span class="ship-roster-open" aria-hidden="true">↗</span></span>'+
    researchFrame(ship)+'</button>';
}
