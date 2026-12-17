import {blackFridayArtwork} from './black-friday-artwork.js';
import {solsticeArtwork} from './solstice-artwork.js';

// Event-only additions to the November painting index. See docs/reconciliation/events-batch.md.
export const reviewedEventArtwork = {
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
