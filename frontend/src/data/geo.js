import { feature } from 'topojson-client';
import countriesTopo from 'world-atlas/countries-110m.json';

// Parsed once, shared by DottedGlobe (polygonsData) and WorldMap (Geographies).
const geo = feature(countriesTopo, countriesTopo.objects.countries);

export const GEO_COLLECTION = geo;
export const GEO_FEATURES = geo.features;
export { countriesTopo };
