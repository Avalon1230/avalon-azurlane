import {combatReference} from './encounters.js';
/** Session-only assumptions reset when the active ship, slot, mode or encounter changes. */
export function createCombatScenario(){
  let key=null,context={};
  return {select(ship,slot,mode,scenario){
    const id=combatReference(scenario,mode)?.id;
    const next=JSON.stringify([ship,slot,mode,id]);
    if(next!==key){key=next;context=id?{encounterId:id}:{};}
    return context;
  }};
}
