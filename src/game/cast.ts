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
  | 'cap-long';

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
    gag: 'films absolutely everything, red cat-eye sunglasses on, festival mode permanently engaged',
    signatureProp: 'phone-up',
    skin: 'skin1',
    hair: 'blonde',
    hairStyle: 'bun',
    top: 'magenta',
    legs: 'magenta',
    shoes: 'white',
    shades: 'red',
    catchphrases: ['THIS IS CONTENT', 'FESTIVAL MODE', 'SAY HI, CHAT', 'SNOW ON THE 17TH JAN, PLEASE'],
  },
  {
    id: 'santi',
    name: 'Santi',
    gag: 'has an ice cream in all weathers',
    signatureProp: 'ice-cream',
    skin: 'skin1',
    hair: 'darkBrown',
    hairStyle: 'messy',
    top: 'charcoal',
    legs: 'navy',
    shoes: 'white',
    stubble: true,
    catchphrases: ['A 99 IN DECEMBER? YES', 'FLAKE, OBVIOUSLY', 'SNOW ON THE 30TH. TRUST ME', 'BRAIN FREEZE'],
  },
  {
    id: 'haydn',
    name: 'Haydn',
    gag: 'is still talking about house prices, in a shirt and tie',
    signatureProp: 'point',
    skin: 'skin1',
    hair: 'ginger',
    hairStyle: 'side-part',
    top: 'shirtBlue',
    legs: 'navy',
    shoes: 'black',
    moustache: 'auburn',
    tie: 'yellow',
    catchphrases: ['£650K FOR A STUDIO?!', 'MY RENT WENT UP AGAIN', '21ST DECEMBER. CALLED IT', 'HAVE YOU SEEN RIGHTMOVE?'],
  },
  {
    id: 'sam',
    name: 'Sam',
    gag: 'is mid running-app challenge, in shorts, in winter',
    signatureProp: 'watch',
    skin: 'skin1',
    hair: 'lightBrown',
    hairStyle: 'short',
    top: 'black',
    legs: 'black',
    shoes: 'red',
    shorts: true,
    beard: true,
    beardColour: 'brown',
    catchphrases: ['PB INCOMING', 'SHORTS ARE A MINDSET', '5K BEFORE BRUNCH', 'SNOW ON THE 21ST. I CAN FEEL IT'],
  },
  {
    id: 'div',
    name: 'Div',
    gag: 'carries a tote bag of home-grown squash',
    signatureProp: 'tote',
    skin: 'skin1',
    hair: 'brown',
    hairStyle: 'curls',
    top: 'jumper',
    legs: 'denim',
    shoes: 'brown',
    catchphrases: ['GROWN IT MYSELF', 'SQUASH, ANYONE?', '17TH DEC, 6AM. SNOW.', 'POLYTUNNEL LIFE'],
  },
  {
    id: 'david',
    name: 'David',
    gag: 'pushes a fixed-gear bike everywhere but never rides it',
    signatureProp: 'bike',
    skin: 'skin1',
    hair: 'auburn',
    hairStyle: 'cycling-cap',
    top: 'jersey',
    legs: 'black',
    shoes: 'white',
    beard: true,
    beardColour: 'auburn',
    cap: { crown: 'cream', peak: 'navy' },
    catchphrases: ['NO GEARS, NO FEARS', 'STEEL FRAME, MATE', '3AM ON THE 11TH. BE READY', 'KUDOS, PLEASE'],
  },
  {
    id: 'rachel',
    name: 'Rachel',
    gag: 'scans the sky with binoculars, hoping to see no snow at all',
    signatureProp: 'binoculars',
    skin: 'skin1',
    hair: 'brown',
    hairStyle: 'cap-long',
    top: 'denim',
    legs: 'navy',
    shoes: 'white',
    cap: { crown: 'salmon', peak: 'salmon' },
    catchphrases: ['NO SNOW. NONE.', 'I SEE... DRIZZLE', 'BINOCULARS NEVER LIE', 'NOT A FLAKE THIS WINTER'],
  },
];
