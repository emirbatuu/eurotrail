import type { Route } from '@/lib/types/database';

export interface RouteCoverMedia {
  src: string;
  alt: string;
  caption: string;
  locationStamp: string;
}

const BY_ROUTE_ID: Record<string, RouteCoverMedia> = {
  'route-baltic-triangle': {
    src: '/images/route-baltic.jpg',
    alt: 'Tallinn terracotta rooftops overlooking the Baltic Sea ferry harbor at golden hour',
    caption: 'Toompea overlook before the morning ferry to Helsinki',
    locationStamp: 'RIGA · TALLINN · HELSINKI',
  },
  'route-central-europe': {
    src: '/images/route-central.jpg',
    alt: 'Classic red Prague tram rolling along cobblestones near the Vltava river in morning light',
    caption: 'Early tram ride across the Vltava before catching RegioJet south',
    locationStamp: 'PRAGUE · VIENNA · BRATISLAVA',
  },
  'route-poland-budget': {
    src: '/images/route-poland.jpg',
    alt: 'Morskie Oko glacial lake in the Tatra Mountains framed by pines and young hikers',
    caption: 'Morning mist lifting over Morskie Oko in the High Tatras',
    locationStamp: 'WARSAW · KRAKOW · ZAKOPANE',
  },
  'route-italy-rail-loop': {
    src: '/images/route-italy.jpg',
    alt: 'Warm terracotta Bologna portico arches glowing in late afternoon Italian sun',
    caption: 'Late afternoon light under Bologna’s porticoes before the Italo train',
    locationStamp: 'BOLOGNA · FLORENCE · PISA',
  },
  'route-balkans-escape': {
    src: '/images/route-balkans.jpg',
    alt: 'Sunset over Sarajevo Ottoman rooftops and green Dinaric hills',
    caption: 'Golden hour above Baščaršija and the Dinaric foothills',
    locationStamp: 'BELGRADE · SARAJEVO',
  },
  'route-budapest-danube': {
    src: '/images/route-budapest.jpg',
    alt: 'Yellow Budapest tram along the Danube embankment at sunset facing Chain Bridge',
    caption: 'Yellow Tram #2 rolling along the Pest embankment at dusk',
    locationStamp: 'BUDAPEST · SZENTENDRE · ESZTERGOM',
  },
  'route-portugal-rail': {
    src: '/images/route-portugal.jpg',
    alt: 'Pastel tiled rooftops and vintage yellow streetcar descending toward the river in Portugal',
    caption: 'Late afternoon Atlantic light along the steep streetcar hills',
    locationStamp: 'PORTO · COIMBRA · LISBON',
  },
  'route-andalusia-sun': {
    src: '/images/route-spain.jpg',
    alt: 'Whitewashed Albaicín alley in Granada framed by orange trees looking toward the Alhambra',
    caption: 'Orange-tree alleys in the Albaicín facing the Alhambra walls',
    locationStamp: 'SEVILLE · CÓRDOBA · GRANADA',
  },
  'route-belgium-rail': {
    src: '/images/route-central.jpg',
    alt: 'Historic European cobblestone canal street in soft morning light',
    caption: 'Quiet morning cobbles between Ghent, Bruges, and Antwerp',
    locationStamp: 'GHENT · BRUGES · ANTWERP',
  },
  'route-adriatic-coast': {
    src: '/images/route-balkans.jpg',
    alt: 'Warm Balkan and Adriatic stone architecture glowing in sunset light',
    caption: 'Stone bridges and terracotta roofs from Mostar down to Dubrovnik',
    locationStamp: 'SPLIT · MOSTAR · DUBROVNIK',
  },
  'route-slovenia-alpine': {
    src: '/images/route-slovenia.jpg',
    alt: 'Emerald-green Lake Bled at sunrise with church island and misty Julian Alps',
    caption: 'First light over Lake Bled from the Ojstrica forest ridge',
    locationStamp: 'LJUBLJANA · BLED · BOHINJ',
  },
  'route-aegean-ferry': {
    src: '/images/route-greece.jpg',
    alt: 'Whitewashed Cycladic harbor village with blue shutters, fishing boats, and approaching ferry',
    caption: 'Morning deck arrival into the Cyclades on Blue Star Ferries',
    locationStamp: 'ATHENS · SYROS · PAROS',
  },
  'route-transylvania-rail': {
    src: '/images/route-poland.jpg',
    alt: 'Carpathian mountain peaks and pine valleys in crisp morning sunlight',
    caption: 'Carpathian pine valleys along the Bucharest–Brașov mountain line',
    locationStamp: 'BUCHAREST · BRAȘOV · SIBIU',
  },
  'route-grand-alpine-week': {
    src: '/images/route-alpine.jpg',
    alt: 'Red Alpine regional train curving across a tall stone viaduct surrounded by snow-dusted peaks',
    caption: 'Crossing the UNESCO Bernina Pass by open-window regional train',
    locationStamp: 'MUNICH · INNSBRUCK · ZURICH · MILAN',
  },
};

const COUNTRY_FALLBACKS: Array<{ match: string[]; media: RouteCoverMedia }> = [
  {
    match: ['hungary'],
    media: BY_ROUTE_ID['route-budapest-danube'],
  },
  {
    match: ['portugal'],
    media: BY_ROUTE_ID['route-portugal-rail'],
  },
  {
    match: ['spain'],
    media: BY_ROUTE_ID['route-andalusia-sun'],
  },
  {
    match: ['slovenia'],
    media: BY_ROUTE_ID['route-slovenia-alpine'],
  },
  {
    match: ['greece'],
    media: BY_ROUTE_ID['route-aegean-ferry'],
  },
  {
    match: ['switzerland', 'austria', 'germany'],
    media: BY_ROUTE_ID['route-grand-alpine-week'],
  },
  {
    match: ['latvia', 'estonia', 'finland', 'lithuania', 'sweden', 'norway'],
    media: BY_ROUTE_ID['route-baltic-triangle'],
  },
  {
    match: ['czechia', 'czech', 'slovakia', 'belgium', 'netherlands'],
    media: BY_ROUTE_ID['route-central-europe'],
  },
  {
    match: ['poland', 'romania'],
    media: BY_ROUTE_ID['route-poland-budget'],
  },
  {
    match: ['italy', 'france'],
    media: BY_ROUTE_ID['route-italy-rail-loop'],
  },
  {
    match: ['serbia', 'bosnia', 'croatia', 'montenegro', 'albania', 'turkey'],
    media: BY_ROUTE_ID['route-balkans-escape'],
  },
];

export const HERO_TRAIN_MEDIA: RouteCoverMedia = {
  src: '/images/hero-train.jpg',
  alt: 'View from a European regional train window with a paper map, coffee, and sunlit hills passing outside',
  caption:
    'Regional train window somewhere between Prague and Vienna — second-class seat, youth ticket',
  locationStamp: 'EUROPEAN STUDENT RAIL LOG',
};

export function getRouteCoverMedia(
  route: Pick<
    Route,
    'id' | 'forked_from_id' | 'countries' | 'origin_city' | 'title'
  >,
): RouteCoverMedia {
  if (BY_ROUTE_ID[route.id]) {
    return BY_ROUTE_ID[route.id];
  }
  if (route.forked_from_id && BY_ROUTE_ID[route.forked_from_id]) {
    return BY_ROUTE_ID[route.forked_from_id];
  }

  const haystack =
    `${route.countries.join(' ')} ${route.origin_city} ${route.title}`.toLowerCase();
  for (const entry of COUNTRY_FALLBACKS) {
    if (entry.match.some((keyword) => haystack.includes(keyword))) {
      return {
        ...entry.media,
        locationStamp:
          route.countries.join(' · ').toUpperCase() ||
          route.origin_city.toUpperCase(),
      };
    }
  }

  return {
    ...HERO_TRAIN_MEDIA,
    locationStamp:
      route.countries.join(' · ').toUpperCase() ||
      route.origin_city.toUpperCase(),
  };
}
