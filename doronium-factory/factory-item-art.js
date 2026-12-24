/* Reusable, original 2D SVG iconography for industrial resources and machines. */
const CRYSTALS = Object.freeze({
  doronium_normal: ["#63e5f0", "#2b91c1", "#b8fbff"],
  doronium_yellow: ["#ffe27a", "#c68d30", "#fff3bb"],
  doronium_ultra: ["#d7b5ff", "#8059d8", "#f0dcff"],
  doronium_blue: ["#7ad6ff", "#2478d0", "#d1f3ff"],
  doronium_red: ["#ff9b8b", "#c33f51", "#ffe0d8"],
  doronium_iron: ["#c7d2dc", "#697d90", "#eef4fa"],
  doronium_orange: ["#ffc17d", "#d36b2b", "#ffedc6"],
  doronium_slightly_rusted: ["#c9ad86", "#826246", "#ead8bd"],
  doronium_rusted: ["#b87956", "#713e31", "#e8b18f"],
  doronium_translucent: ["#d9ffff", "#70c6d0", "#ffffff"],
  doronium_thermal_crystal: ["#ff9b51", "#c83d22", "#ffe2a0"],
  doronium_cold_crystal: ["#b5efff", "#3d9dd6", "#effcff"],
  doronium_black: ["#8993ab", "#20283a", "#dbe4ff"],
  doronium_special_edition: ["#ffe6a3", "#c28c39", "#fff8de"],
  doronium_limited_edition: ["#ffb7e6", "#a54f9f", "#fff0fc"],
  infinity: ["#b4ffff", "#5f5ee7", "#ffffff"],
  specialDoronium: ["#f7e5a4", "#9e7b39", "#fff9d4"]
});

const MACHINE_STYLE = Object.freeze({
  machine_conveyor:["#8bd7e8","#31596c","#e7fbff"],
  machine_belt_fast:["#8bd7e8","#31596c","#e7fbff"],
  machine_belt_ultra:["#8bd7e8","#31596c","#e7fbff"],
  machine_storage:["#dbbd7b","#785b34","#fff1c3"],
  machine_doronium_fusion:["#b8f5ff","#4351a6","#ffffff"],
  machine_smelt:["#ffbc72","#8d3c29","#fff1cf"],
  machine_assembler:["#91dec0","#2a7667","#e0fff0"],
  machine_compressor:["#ffc17d","#914a31","#fff0cf"],
  machine_high_pressure_compressor:["#ffc17d","#914a31","#fff0cf"],
  machine_ultra_compressor:["#ffc17d","#914a31","#fff0cf"],
  machine_furnace:["#ffc17d","#914a31","#fff0cf"],
  machine_electric_furnace:["#ffc17d","#914a31","#fff0cf"],
  machine_doronium_furnace:["#ffc17d","#914a31","#fff0cf"],
  machine_wiremill:["#94d6c3","#306d64","#e0fff5"],
  machine_oil_drill:["#bdc9d1","#4b5c6a","#f0f7fa"],
  machine_rolling_mill:["#94d6c3","#306d64","#e0fff5"],
  machine_refinery:["#94d6c3","#306d64","#e0fff5"],
  machine_auto_crafter:["#c5b5ff","#564b91","#f0eaff"],
  machine_auto_miner:["#bdc9d1","#4b5c6a","#f0f7fa"],
  machine_auto_furnace:["#ffc17d","#914a31","#fff0cf"],
  machine_auto_electric_furnace:["#ffc17d","#914a31","#fff0cf"],
  machine_packager_1:["#e7c77f","#775b37","#fff3cd"],
  machine_packager_2:["#e7c77f","#775b37","#fff3cd"],
  machine_packager_3:["#e7c77f","#775b37","#fff3cd"],
  machine_storage:["#e7c77f","#775b37","#fff3cd"],
  machine_conveyor:["#8bdce5","#285f72","#e7ffff"],
  machine_maglev_conveyor:["#8bdce5","#285f72","#e7ffff"],
  machine_rapid_cooler:["#9de7ef","#3b7886","#eaffff"],
  machine_dori_harvester:["#bdc9d1","#4b5c6a","#f0f7fa"],
  machine_carbon_extractor:["#bdc9d1","#4b5c6a","#f0f7fa"],
  machine_wood_bridge:["#8bdce5","#285f72","#e7ffff"],
  machine_iron_bridge:["#8bdce5","#285f72","#e7ffff"],
  machine_concrete_bridge:["#8bdce5","#285f72","#e7ffff"],
  machine_air_conditioner:["#9de7ef","#3b7886","#eaffff"],
  machine_fan:["#9de7ef","#3b7886","#eaffff"],
  machine_heater:["#9de7ef","#3b7886","#eaffff"],
  machine_control_computer:["#c5b5ff","#564b91","#f0eaff"],
  machine_solar_panel:["#f2d27e","#775b2e","#fff4ca"],
  machine_wind_turbine:["#f2d27e","#775b2e","#fff4ca"],
  machine_thermal_generator:["#f2d27e","#775b2e","#fff4ca"],
  machine_doronium_generator:["#f2d27e","#775b2e","#fff4ca"],
  machine_energy_battery:["#f2d27e","#775b2e","#fff4ca"],
  machine_large_energy_battery:["#f2d27e","#775b2e","#fff4ca"],
  machine_shape_converter:["#c5b5ff","#564b91","#f0eaff"],
  machine_magnetic_inserter:["#8bdce5","#285f72","#e7ffff"],
  machine_item_elevator:["#8bdce5","#285f72","#e7ffff"],
  machine_water_elevator:["#8bdce5","#285f72","#e7ffff"],
  machine_maglev_elevator:["#8bdce5","#285f72","#e7ffff"],
  machine_sorter:["#8bdce5","#285f72","#e7ffff"],
  machine_merger:["#8bdce5","#285f72","#e7ffff"],
  machine_distributor:["#8bdce5","#285f72","#e7ffff"],
  machine_transformer:["#f2d27e","#775b2e","#fff4ca"],
  machine_shipping_center:["#8bdce5","#285f72","#e7ffff"],
  machine_quality_checker:["#c5b5ff","#564b91","#f0eaff"],
  machine_auto_quality_checker:["#c5b5ff","#564b91","#f0eaff"],
  machine_doronium_compressor:["#ffc17d","#914a31","#fff0cf"],
  machine_doronium_fusion:["#c5b5ff","#564b91","#f0eaff"],
  machine_resource_copier:["#c5b5ff","#564b91","#f0eaff"],
  machine_item_copier:["#c5b5ff","#564b91","#f0eaff"],
  machine_harvester:["#e9a1a9","#833f4a","#fff0d7"]
});
function machineIcon(id,size){
  const [light,dark,highlight]=MACHINE_STYLE[id]||["#9ac4d4","#36586c","#effaff"];
  let shape;
  if(id.includes("conveyor")||id.includes("belt")){
    shape='<path d="M13 56 L87 56 L87 72 L13 72Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M19 48 H81 L88 57 H12Z" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><path d="M22 47 L33 35 L44 47 L55 35 L66 47 L77 35" fill="none" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="80" r="4" fill="'+highlight+'"/><circle cx="75" cy="80" r="4" fill="'+highlight+'"/>';
  }else if(id.includes("storage")){
    shape='<path d="M20 30 L50 15 L80 30 L80 76 L50 91 L20 76Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M20 30 L50 45 L80 30 L50 15Z" fill="'+light+'"/><path d="M50 45 V90 M31 36 L31 68 M69 36 L69 68" stroke="'+highlight+'" stroke-width="3"/>';
  }else if(id.includes("fusion")){
    shape='<path d="M50 12 L61 36 L87 41 L68 59 L72 86 L50 73 L28 86 L32 59 L13 41 L39 36Z" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><circle cx="50" cy="51" r="13" fill="'+dark+'" stroke="'+highlight+'" stroke-width="3"/><circle cx="50" cy="51" r="5" fill="#fff"/>';
  }else if(id.includes("smelt")){
    shape='<path d="M28 83 V29 H72 V83Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M36 29 L42 14 H58 L64 29" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><path d="M38 70 Q30 55 48 41 Q43 57 61 52 Q72 70 50 76Z" fill="#ffb35e"/>';
  }else if(id.includes("assembler")){
    shape='<rect x="19" y="21" width="62" height="61" rx="9" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><rect x="33" y="35" width="34" height="32" rx="4" fill="'+light+'"/><path d="M50 9 V22 M50 82 V94 M8 50 H19 M81 50 H93" stroke="'+highlight+'" stroke-width="4"/><circle cx="50" cy="51" r="7" fill="'+dark+'"/>';
  }else if(id.includes("harvester")){
    shape='<path d="M18 69 L32 42 L52 26 L75 40 L84 68Z" fill="'+light+'" stroke="'+dark+'" stroke-width="4"/><path d="M50 16 V40 M39 28 L50 16 L61 28" fill="none" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="59" r="11" fill="'+dark+'"/>';
  }else if(id.includes("furnace")){
    shape='<path d="M27 84 V31 H73 V84Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M36 31 L42 15 H58 L64 31" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><path d="M39 73 Q30 60 47 43 Q45 59 60 53 Q72 72 50 78Z" fill="#ffb35e"/><path d="M36 39 H64" stroke="'+highlight+'" stroke-width="2"/>';
  }else if(id.includes("compressor")||id.includes("rolling")||id.includes("wiremill")){
    shape='<rect x="17" y="55" width="66" height="22" rx="5" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M26 54 V34 H74 V54" fill="'+light+'" stroke="'+highlight+'" stroke-width="4"/><circle cx="35" cy="50" r="9" fill="'+dark+'" stroke="'+highlight+'" stroke-width="3"/><circle cx="65" cy="50" r="9" fill="'+dark+'" stroke="'+highlight+'" stroke-width="3"/><path d="M50 15 V34 M42 24 L50 34 L58 24" fill="none" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round"/>';
  }else if(id.includes("miner")||id.includes("drill")||id.includes("extractor")||id.includes("harvester")){
    shape='<path d="M19 77 L29 45 H71 L81 77Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M50 13 V52 M39 26 L50 13 L61 26" fill="none" stroke="'+light+'" stroke-width="5" stroke-linecap="round"/><path d="M41 56 L50 70 L59 56" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><circle cx="50" cy="48" r="7" fill="'+highlight+'"/>';
  }else if(id.includes("solar")){
    shape='<path d="M15 29 L85 29 L77 73 L23 73Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M24 38 H76 M21 51 H79 M28 64 H72 M38 30 L34 72 M52 30 V72 M66 30 L70 72" stroke="'+light+'" stroke-width="3"/><path d="M50 73 V86 M34 87 H66" stroke="'+highlight+'" stroke-width="4"/>';
  }else if(id.includes("wind")||id.includes("fan")||id.includes("cooler")||id.includes("air_conditioner")){
    shape='<circle cx="50" cy="50" r="31" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><circle cx="50" cy="50" r="7" fill="'+highlight+'"/><path d="M50 44 C42 22 57 14 65 24 C72 34 57 42 53 48Z M56 50 C78 40 86 55 76 64 C66 72 58 57 52 53Z M47 55 C42 78 25 80 21 67 C18 53 37 51 46 48Z" fill="'+light+'" stroke="'+highlight+'" stroke-width="2"/>';
  }else if(id.includes("battery")||id.includes("transformer")||id.includes("generator")){
    shape='<rect x="22" y="25" width="56" height="53" rx="7" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M40 18 H60 V25 H40Z" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><path d="M55 33 L39 55 H50 L45 70 L65 47 H54Z" fill="'+light+'" stroke="'+highlight+'" stroke-width="2" stroke-linejoin="round"/><path d="M29 84 H71" stroke="'+highlight+'" stroke-width="4"/>';
  }else if(id.includes("packager")||id.includes("shipping")){
    shape='<path d="M15 39 L50 20 L85 39 V77 L50 92 L15 77Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M15 39 L50 58 L85 39 L50 20Z" fill="'+light+'" stroke="'+highlight+'" stroke-width="3"/><path d="M50 58 V91 M35 31 L65 48 M65 31 L35 48" stroke="'+highlight+'" stroke-width="3"/><rect x="38" y="58" width="24" height="17" rx="2" fill="#102638" stroke="'+highlight+'" stroke-width="2"/>';
  }else if(id.includes("sorter")||id.includes("merger")||id.includes("distributor")||id.includes("elevator")||id.includes("magnetic")){
    shape='<path d="M15 69 H40 V50 H60 V30 H85" fill="none" stroke="'+light+'" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 31 H40 V50 M60 50 H85 V69" fill="none" stroke="'+highlight+'" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M77 22 L87 30 L77 38 M77 61 L87 69 L77 77" fill="none" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
  }else if(id.includes("control")||id.includes("quality")||id.includes("copier")||id.includes("converter")||id.includes("crafter")){
    shape='<rect x="18" y="20" width="64" height="62" rx="9" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><rect x="31" y="32" width="38" height="31" rx="3" fill="'+light+'" opacity=".88"/><path d="M39 42 H61 M39 50 H56" stroke="'+dark+'" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="72" r="3" fill="'+highlight+'"/><path d="M50 8 V20 M9 51 H18 M82 51 H91" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round"/>';
  }else if(id.includes("bridge")){
    shape='<path d="M12 68 H88 M18 68 V39 H82 V68 M18 39 L50 19 L82 39" fill="none" stroke="'+light+'" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 41 V68 M42 31 V68 M58 31 V68 M73 41 V68" stroke="'+highlight+'" stroke-width="3"/><path d="M12 78 H88" stroke="'+dark+'" stroke-width="7"/>';
  }else{
    shape='<path d="M20 30 L50 15 L80 30 L80 76 L50 91 L20 76Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M20 30 L50 45 L80 30 L50 15Z" fill="'+light+'"/><rect x="38" y="53" width="24" height="20" rx="3" fill="#102638" stroke="'+highlight+'" stroke-width="2"/>';
  }
  return svgShell(size,shape,light);
}

const MATERIAL = Object.freeze({
  doriFur: ["#fff9ed", "#c7b9a1", "#ffffff"],
  doriMeat: ["#ec927a", "#9d4a45", "#ffd0ad"],
  wood: ["#ce9c5b", "#704529", "#f5d2a0"],
  stone: ["#c4ccd1", "#586875", "#eef4f5"],
  ironOre: ["#aab4bc", "#44515f", "#e7edf4"],
  copperOre: ["#efa36d", "#9a563e", "#ffe0ba"],
  coal: ["#77808a", "#222a34", "#c0c8d2"],
  quartz: ["#c8e7f4", "#5c91aa", "#f6ffff"],
  goldOre: ["#f4cf73", "#a2742d", "#fff3c2"],
  diamond: ["#b5f8ff", "#3d8bc4", "#f4ffff"],
  ironPlate: ["#c8d5df", "#63798e", "#f0f8ff"],
  wire: ["#f3ca83", "#a66f36", "#fff0c8"],
  copperWire: ["#f0a46d", "#94502e", "#ffe1bd"],
  circuit: ["#83d7b7", "#2c7266", "#d7ffe8"],
  basicCircuit: ["#91dec0", "#2a7667", "#e0fff0"],
  water: ["#8be4ff", "#2e88c5", "#e4fbff"]
});

const CRYSTAL_PATH = "M50 7 L79 27 L89 58 L67 91 L32 91 L11 58 L21 27 Z";
const CRYSTAL_FACETS = '<path d="M50 7 L50 91 L11 58 Z" fill="#ffffff" opacity=".25"/><path d="M50 7 L89 58 L50 91 Z" fill="#07192b" opacity=".16"/><path d="M21 27 L79 27 L50 7 Z" fill="#ffffff" opacity=".3"/><path d="M11 58 L50 91 L32 91 Z" fill="#061a2c" opacity=".18"/><path d="M79 27 L89 58 L67 91 L50 91 Z" fill="#ffffff" opacity=".11"/>';
function svgShell(size, content, glow = "#65d8e9") {
  return '<svg class="industrial-item-art" width="'+size+'" height="'+size+'" viewBox="0 0 100 100" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="94" height="94" rx="23" fill="#102638" stroke="#6c91a6" stroke-opacity=".48" stroke-width="2"/><circle cx="50" cy="48" r="30" fill="'+glow+'" opacity=".16"/>'+content+'</svg>';
}
function crystalIcon(colors, size) {
  const [light, dark, highlight] = colors;
  const body = '<path d="'+CRYSTAL_PATH+'" fill="'+light+'" stroke="'+highlight+'" stroke-width="3" stroke-linejoin="round"/>'+CRYSTAL_FACETS+'<path d="M21 27 L79 27 L50 91 Z" fill="'+dark+'" opacity=".25"/><path d="M28 29 L47 16 L40 45 L24 57 Z" fill="#ffffff" opacity=".72"/><path d="M57 29 L74 31 L64 43" fill="none" stroke="'+highlight+'" stroke-width="3" stroke-linecap="round"/><path d="M17 64 L22 68 M82 19 L86 15" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>';
  return svgShell(size, body, light);
}
function materialIcon(id, colors, size) {
  const [light, dark, highlight] = colors;
  let shape = "";
  if (id === "doriFur") {
    shape = '<path d="M26 59 C15 42 30 22 48 27 C58 12 80 25 74 43 C91 55 74 78 57 71 C45 88 20 77 26 59Z" fill="'+light+'" stroke="'+dark+'" stroke-width="5"/><path d="M31 49 C43 35 62 36 68 50 C73 63 58 73 45 66 C35 62 35 54 44 49 C52 44 60 51 55 58" fill="none" stroke="'+dark+'" stroke-width="5" stroke-linecap="round"/><path d="M31 39 Q39 26 51 31" fill="none" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round"/>';
  } else if (id === "doriMeat") {
    shape = '<path d="M50 16 C72 20 83 41 75 61 C68 79 46 87 30 75 C11 60 17 33 34 22Z" fill="'+light+'" stroke="'+dark+'" stroke-width="5"/><path d="M34 30 Q51 19 66 35" fill="none" stroke="'+highlight+'" stroke-width="5" stroke-linecap="round"/><path d="M27 56 Q48 43 70 55" fill="none" stroke="'+dark+'" stroke-opacity=".35" stroke-width="4"/><path d="M39 17 Q49 7 60 16" fill="none" stroke="#88c98b" stroke-width="5" stroke-linecap="round"/>';
  } else if (id === "wood") {
    shape = '<path d="M18 36 L68 25 L82 39 L31 52Z" fill="'+light+'" stroke="'+dark+'" stroke-width="4"/><path d="M18 36 L18 64 L31 78 L31 52Z" fill="'+dark+'"/><path d="M31 52 L82 39 L82 66 L31 78Z" fill="'+light+'" stroke="'+dark+'" stroke-width="4"/><path d="M44 55 L73 48 M44 65 L70 58" stroke="'+highlight+'" stroke-width="3" stroke-linecap="round"/>';
  } else if (id === "water") {
    shape = '<path d="M50 13 C41 29 23 48 24 65 C25 82 40 89 52 85 C68 81 79 68 73 53 C69 42 59 26 50 13Z" fill="'+light+'" stroke="'+dark+'" stroke-width="4"/><path d="M39 58 Q38 73 50 75" fill="none" stroke="'+highlight+'" stroke-width="6" stroke-linecap="round"/>';
  } else if (id.includes("wire") || id === "wire") {
    shape = '<ellipse cx="50" cy="50" rx="27" ry="25" fill="none" stroke="'+dark+'" stroke-width="8"/><ellipse cx="50" cy="50" rx="18" ry="16" fill="none" stroke="'+light+'" stroke-width="7"/><path d="M72 30 C89 23 85 48 69 49 C54 50 40 50 35 64 C29 79 53 81 64 71" fill="none" stroke="'+highlight+'" stroke-width="6" stroke-linecap="round"/>';
  } else if (id.toLowerCase().includes("circuit") || id === "sensor" || id === "controlModule") {
    shape = '<rect x="22" y="22" width="56" height="56" rx="8" fill="'+dark+'" stroke="'+highlight+'" stroke-width="3"/><rect x="34" y="34" width="32" height="32" rx="4" fill="'+light+'" stroke="'+highlight+'" stroke-width="2"/><path d="M31 10 V22 M50 10 V22 M69 10 V22 M31 78 V90 M50 78 V90 M69 78 V90 M10 31 H22 M10 50 H22 M10 69 H22 M78 31 H90 M78 50 H90 M78 69 H90" stroke="'+highlight+'" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="50" r="7" fill="'+dark+'"/>';
  } else if (id.toLowerCase().includes("plate") || id.toLowerCase().includes("ingot")) {
    shape = '<path d="M18 37 L64 24 L84 39 L38 53Z" fill="'+light+'" stroke="'+dark+'" stroke-width="4"/><path d="M18 37 L18 64 L38 79 L38 53Z" fill="'+dark+'"/><path d="M38 53 L84 39 L84 66 L38 79Z" fill="'+light+'" stroke="'+dark+'" stroke-width="4"/><path d="M26 42 L63 31" stroke="'+highlight+'" stroke-width="3"/>';
  } else if (id.toLowerCase().includes("ore") || id === "stone" || id === "coal" || id === "diamond" || id === "quartz") {
    shape = '<path d="M18 57 L29 28 L55 17 L81 36 L78 67 L52 83 L25 75Z" fill="'+light+'" stroke="'+dark+'" stroke-width="5" stroke-linejoin="round"/><path d="M29 28 L51 46 L18 57Z M55 17 L51 46 L81 36Z M51 46 L78 67 L52 83Z" fill="'+dark+'" opacity=".32"/><path d="M33 31 L50 25" stroke="'+highlight+'" stroke-width="4" stroke-linecap="round"/>';
  } else {
    shape = '<path d="M25 31 L70 31 L80 45 L74 70 L50 83 L25 70 L18 46Z" fill="'+light+'" stroke="'+dark+'" stroke-width="5"/><path d="M36 39 L63 39 L69 51 L50 68 L31 51Z" fill="'+highlight+'" opacity=".65"/><circle cx="50" cy="54" r="6" fill="'+dark+'"/>';
  }
  return svgShell(size, shape, light);
}

export function renderIndustrialItemIcon(itemID, size = 40) {
  const id = String(itemID || "item");
  const px = Math.max(20, Math.min(96, Math.floor(Number(size) || 40)));
  const crystal = CRYSTALS[id];
  if (crystal) return crystalIcon(crystal, px);
  if (id.startsWith("doronium_")) return crystalIcon(CRYSTALS.doronium_normal, px);
  const colors = MATERIAL[id];
  if (colors) return materialIcon(id, colors, px);
  if(MACHINE_STYLE[id])return machineIcon(id,px);
  if(id.startsWith("pack")){
    const stage=Math.max(1,Math.min(3,Number(id.match(/^pack([1-3])/)?.[1])||1));
    const gold=["#e4c17d","#81613c","#fff2c9"];const [light,dark,highlight]=gold;
    const shape='<path d="M18 35 L50 18 L82 35 L82 70 L50 87 L18 70Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="4"/><path d="M18 35 L50 52 L82 35 L50 18Z" fill="'+light+'"/><path d="M50 52 V87" stroke="'+highlight+'" stroke-width="3"/><circle cx="50" cy="54" r="'+(stage*5+4)+'" fill="#102638" stroke="'+highlight+'" stroke-width="3"/><text x="50" y="59" font-size="13" text-anchor="middle" fill="#fff">'+stage+'</text>';
    return svgShell(px,shape,light);
  }
  if (id.startsWith("machine_")){
    return machineIcon(id,px);
  }
  if (id.startsWith("pack")) {
    const color = id.startsWith("machine_") ? ["#9ac4d4","#36586c","#effaff"] : ["#e5c37c","#82623b","#fff2c9"];
    const [light,dark,highlight] = color;
    const shape = '<path d="M18 33 L50 17 L82 33 L82 70 L50 87 L18 70Z" fill="'+dark+'" stroke="'+highlight+'" stroke-width="3"/><path d="M18 33 L50 49 L82 33 L50 17Z" fill="'+light+'"/><path d="M18 33 L50 49 L50 87 L18 70Z" fill="'+dark+'"/><path d="M50 49 L82 33 L82 70 L50 87Z" fill="'+light+'"/><path d="M38 56 L63 56 L63 72 L38 72Z" fill="#102638" stroke="'+highlight+'" stroke-width="2"/><path d="M43 61 H58 M43 66 H54" stroke="'+highlight+'" stroke-width="2"/>';
    return svgShell(px, shape, light);
  }
  return materialIcon(id, ["#aac4d2","#486274","#f1fbff"], px);
}
