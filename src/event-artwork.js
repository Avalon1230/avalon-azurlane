import {blackFridayArtwork} from './black-friday-artwork.js';
import {solsticeArtwork} from './solstice-artwork.js';

// EN winter shop, December 24. Source pins and regional deadlines in the Odyssey handoff.
const winterRoot='https://raw.githubusercontent.com/Fernando2603/AzurLane/1ba7b3f5978db9627e1fdedb169e4277d48a671b/images/skin/';
const winterOutfits=Object.fromEntries([
  ["10233","Fargo","102332","Fargo's Special Service",false],
  ["29906","Duncan","299061","Bunny Spy on the Trail of Secrets",true],
  ["39908","Takahashi","399081","A Toast Under the Dancing Shadows",false],
  ["49911","Max Immelmann","499111","Treasure-Guarding Dragon",false],
  ["80503","Alsace","805034","Hands Bound, Fantasy Unbound",false],
  ["89905","Orage","899051","Somebunny's Secret Spot",false],
  ["129901","Valparaíso","1299011","Customer Hogger",false],
].map(([shipId,shipName,id,name,cutout])=>[shipId,[{
  shipId,shipName,id,name,eventId:'winter-outfits-2026',source:'reconstructed',
  acquisition:'Winter Outfit Shop · Second Wave. See Events for regional deadlines.',
  images:{painting:winterRoot+id+'/painting.png',
    paintingNoBackground:cutout?winterRoot+id+'/painting_n.png':null}
}]]));
// Event-only additions to the November painting index. See docs/reconciliation/events-batch.md.
export const reviewedEventArtwork = {
  ...winterOutfits,
  ...blackFridayArtwork,
  ...solsticeArtwork,
  '20235': [{
    id:'202352', shipId:'20235', shipName:'Cleopatra', name:'Trial of Refreshing Blessings',
    eventId:'veritas-outfit-shop', source:'reconstructed', acquisition:'Limited Veritas Academy outfit shop.',
    images:{
      painting:'https://raw.githubusercontent.com/Fernando2603/AzurLane/main/images/skin/202352/painting.png',
      paintingNoBackground:'https://raw.githubusercontent.com/Fernando2603/AzurLane/main/images/skin/202352/painting_n.png',
    },
  }],
  '40804': [{
    id:'408043', shipId:'40804', shipName:'U-556', name:"Little Imp's Premium Parfait",
    eventId:'cruise-missions-december-2026', source:'reconstructed', acquisition:'December 2026 Cruise Missions paid pass reward.',
    images:{
      painting:'https://raw.githubusercontent.com/Fernando2603/AzurLane/main/images/skin/408043/painting.png',
      paintingNoBackground:'https://raw.githubusercontent.com/Fernando2603/AzurLane/main/images/skin/408043/painting_n.png',
    },
  }],
};
