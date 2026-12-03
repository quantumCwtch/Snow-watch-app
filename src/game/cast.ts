// The seven friends: original pixel-art versions of the real people behind the bets.
import type { ColourName } from './palette';
import type { PropId } from './props';

export type HairStyle =
  | 'bun'
  | 'beanie'
  | 'cap'
  | 'headphones'
  | 'headband'
  | 'curls'
  | 'side-part'
  | 'messy'
  | 'short'
  | 'cycling-cap'
  | 'cap-long'
  | 'helmet';

export interface CastMember {
  id: string;
  name: string;
  gag: string;
  signatureProp: PropId;
  skin: ColourName;
  hair: ColourName;
  hairStyle: HairStyle;
  top: ColourName;
  legs: ColourName;
  shoes: ColourName;
  beard?: boolean;
  beardColour?: ColourName;
  stubble?: boolean;
  moustache?: ColourName;
  glasses?: boolean;
  /** Coloured sunglasses (cat-eye). */
  shades?: ColourName;
  tie?: ColourName;
  /** Vertical stripes over the top colour (football shirts). */
  stripes?: ColourName;
  shorts?: boolean;
  cap?: { crown: ColourName; peak: ColourName };
  /** Lines this character says in any weather. */
  catchphrases: string[];
}

/**
 * The seven real-life friends, drawn to match their photos (and their pixel-art
 * avatars in src/game/avatars.ts). Each keeps the same name and look every day.
 */
export const NAMES = ['Div', 'Haydn', 'Santi', 'David', 'Sophie', 'Sam', 'Rachel'] as const;

export const CAST: CastMember[] = [
  {
    id: 'sophie',
    name: 'Sophie',
    gag: 'is dressed for a gala at all times, first to the party and first to nod off',
    signatureProp: 'cocktail',
    skin: 'skin1',
    hair: 'blonde',
    hairStyle: 'bun',
    top: 'magenta',
    legs: 'magenta',
    shoes: 'white',
    shades: 'red',
    catchphrases: [
      'BORN AND BRED IN ISLINGTON, DARLING',
      "AND HOW DOES THAT MAKE YOU FEEL?",
      'ZZZ... NO, I\'M AWAKE!',
      'YES, HAYDN. FASCINATING.',
    ],
  },
  {
    id: 'santi',
    name: 'Santi',
    gag: 'walks the dog in an Argentina shirt, planning the next asado',
    signatureProp: 'dog',
    skin: 'skin1',
    hair: 'darkBrown',
    hairStyle: 'messy',
    top: 'white',
    stripes: 'albiceleste',
    legs: 'navy',
    shoes: 'white',
    stubble: true,
    catchphrases: ['MESSI IS THE GOAT', 'MALBEC, OBVIOUSLY', 'ASADO AT MINE?', 'FINE. THE FALKLANDS ARE BRITISH.'],
  },
  {
    id: 'haydn',
    name: 'Haydn',
    gag: 'philosophises loudly in a shirt and tie, guitar at the ready',
    signatureProp: 'guitar',
    skin: 'skin1',
    hair: 'ginger',
    hairStyle: 'side-part',
    top: 'shirtBlue',
    legs: 'navy',
    shoes: 'black',
    moustache: 'auburn',
    tie: 'yellow',
    catchphrases: [
      'WHAT IF SNOW IS JUST SHY RAIN?',
      'PIGEONS ARE THE REAL REGULATORS',
      'AND THAT, SOPHIE, IS WHY TIME IS A FLAT WHITE',
      'TECHNICALLY, NELSON IS ALSO A COLUMN',
    ],
  },
  {
    id: 'sam',
    name: 'Sam',
    gag: 'brings veg from the allotment and a deadpan one-liner for every occasion',
    signatureProp: 'leek',
    skin: 'skin1',
    hair: 'lightBrown',
    hairStyle: 'short',
    top: 'black',
    stripes: 'white',
    legs: 'black',
    shoes: 'red',
    beard: true,
    beardColour: 'brown',
    catchphrases: ['GREAT. WEATHER.', 'I GREW THIS LEEK', 'HOWAY THE LADS', 'MY MODEL PREDICTS... RAIN'],
  },
  {
    id: 'div',
    name: 'Div',
    gag: 'is filming a nature documentary about the pigeons of Trafalgar Square',
    signatureProp: 'camera',
    skin: 'skin1',
    hair: 'brown',
    hairStyle: 'curls',
    top: 'jumper',
    legs: 'denim',
    shoes: 'brown',
    catchphrases: [
      'HERE, THE PIGEON STALKS ITS CRUST',
      "AND... CUT. ONE MORE TAKE.",
      'I COULD FORGE A BETTER LION',
      'GOLDEN HOUR, EVERYONE!',
    ],
  },
  {
    id: 'david',
    name: 'David',
    gag: 'wheels a road bike everywhere, talking watts, wind turbines and the next Devon adventure',
    signatureProp: 'bike',
    skin: 'skin1',
    hair: 'darkBrown',
    hairStyle: 'helmet',
    top: 'jersey',
    legs: 'black',
    shoes: 'white',
    beard: true,
    beardColour: 'darkBrown',
    catchphrases: [
      'NEW PB UP DARTMOOR',
      'WE COULD POWER LONDON WITH THIS WIND',
      'POWDER DAY? FINALLY',
      'ONE MORE SONG ON THE GUITAR',
    ],
  },
  {
    id: 'rachel',
    name: 'Rachel',
    gag: 'is fresh from a cold-water swim with a pastry in hand',
    signatureProp: 'croissant',
    skin: 'skin1',
    hair: 'brown',
    hairStyle: 'cap-long',
    top: 'denim',
    legs: 'navy',
    shoes: 'white',
    cap: { crown: 'salmon', peak: 'salmon' },
    catchphrases: [
      "DOCTOR'S ORDERS: ONE MORE PASTRY",
      'THE FOUNTAIN LOOKS SWIMMABLE',
      'YOUR PLATELETS ARE FINE',
      'NO SNOW. NONE. TRUST ME.',
    ],
  },
];
