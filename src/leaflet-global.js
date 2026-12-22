// leaflet.heat is an old-style plugin that adds itself to a global L: provide it before it loads.
import L from "leaflet";

window.L = L;
export default L;
