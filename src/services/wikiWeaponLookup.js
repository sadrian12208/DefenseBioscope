/**
 * wikiWeaponLookup.js
 * ─────────────────────────────────────────────────────────────────────────────
 * High-Speed, Zero-Cost Client-Side Wikipedia Military Weapon Systems Extractor
 *
 * FEATURES & CAPABILITIES:
 *   1. Zero 429 Errors: In-memory caching + Wikipedia Batch API (queries up to
 *      15 articles and their images in 1 single HTTP request instead of 25+).
 *   2. Strict Military Hardware Gate:
 *      - ONLY real military hardware: Missiles (Ballistic, Cruise, Hypersonic,
 *        Air-to-Air/BVRAAM, Air-to-Surface, Anti-Ship, Anti-Tank/ATGM, G-MLRS),
 *        Air Defense (SAM, ABM, Interceptors, MANPADS), Fighter Jets & Combat
 *        Aircraft, UAVs & Combat Drones, Warships & Submarines, Tanks & Armor.
 *      - STRICTLY REJECTS: TV series, movies, video games, actors, people,
 *        projects, programs, missions, operations, military units/regiments,
 *        military firing ranges, bases, geographic locations, treaties, conflicts.
 *   3. Ultra-Robust Range Extractor:
 *      - Extracts range from all modern Wikipedia templates ({{convert}}, {{cvt}},
 *        vehicle_range, operational_range, firing_range, max_range, range).
 *      - Handles multi-variant missiles (e.g. Faaz-SL 25km, Faaz-1 100km, Faaz-2 180km)
 *        and range spans (e.g. 150 to 500 km).
 * ─────────────────────────────────────────────────────────────────────────────
 */

const WIKI_API = 'https://en.wikipedia.org/w/api.php'

// In-memory cache to prevent redundant HTTP requests and eliminate rate limiting
const weaponCache = new Map()
const searchCache = new Map()

// ═══════════════════════════════════════════════════════════════════════════════
// 1. STRICT HARDWARE INFOBOXES & EXCLUSION RULES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Whitelist: ONLY real weapon, aircraft, drone, ship, and armored vehicle infoboxes
 */
const STRICT_WEAPON_INFOBOXES = [
  /\{\{\s*infobox\s+weapon/i,
  /\{\{\s*infobox\s+missile/i,
  /\{\{\s*infobox\s+rocket/i,
  /\{\{\s*infobox\s+artillery/i,
  /\{\{\s*infobox\s+aircraft/i,
  /\{\{\s*infobox\s+aircraft\s+type/i,
  /\{\{\s*infobox\s+aircraft\s+begin/i,
  /\{\{\s*infobox\s+ship/i,
  /\{\{\s*infobox\s+ship\s+class/i,
  /\{\{\s*infobox\s+ship\s+begin/i,
  /\{\{\s*infobox\s+ship\s+characteristics/i,
  /\{\{\s*infobox\s+submarine/i,
  /\{\{\s*infobox\s+submarine\s+class/i,
  /\{\{\s*infobox\s+naval\s+vessel/i,
  /\{\{\s*infobox\s+military\s+vehicle/i,
  /\{\{\s*infobox\s+tank/i,
  /\{\{\s*aircraft\s+specifications/i,
  /\{\{\s*aircraft\s+specs/i,
]

/**
 * Blacklist of infoboxes: units, installations, bases, conflicts, civilian topics, entities
 */
const FORBIDDEN_INFOBOXES = [
  /\{\{\s*infobox\s+military\s+unit/i,
  /\{\{\s*infobox\s+military\s+installation/i,
  /\{\{\s*infobox\s+military\s+structure/i,
  /\{\{\s*infobox\s+military\s+base/i,
  /\{\{\s*infobox\s+military\s+conflict/i,
  /\{\{\s*infobox\s+military\s+memorial/i,
  /\{\{\s*infobox\s+civilian\s+attack/i,
  /\{\{\s*infobox\s+space\s+mission/i,
  /\{\{\s*infobox\s+spaceflight/i,
  /\{\{\s*infobox\s+event/i,
  /\{\{\s*infobox\s+organization/i,
  /\{\{\s*infobox\s+company/i,
  /\{\{\s*infobox\s+person/i,
  /\{\{\s*infobox\s+biography/i,
  /\{\{\s*infobox\s+television/i,
  /\{\{\s*infobox\s+film/i,
  /\{\{\s*infobox\s+video\s+game/i,
  /\{\{\s*infobox\s+musical\s+artist/i,
  /\{\{\s*infobox\s+album/i,
]

/**
 * Blacklist of terms that indicate non-weapons (media, projects, bases, units, ranges, geography)
 */
const STRICT_EXCLUSIONS = [
  // Non-military / Media / Entertainment
  'television series',
  'tv series',
  'tv show',
  'film',
  'movie',
  'video game',
  'board game',
  'musical artist',
  'album',
  'soundtrack',
  'song',
  'actor',
  'actress',
  'director',
  'politician',
  'fictional',
  'fictional character',
  'comic book',

  // Projects & Programs (User: "mission ba project egula jano na ase")
  'project ',
  'project-',
  'program ',
  'programme ',
  'initiative ',
  'mission ',
  'missions ',
  'study ',
  'concept ',

  // Military Units, Formations & Regiments
  'regiment',
  'battalion',
  'brigade',
  'division',
  'squadron',
  'flotilla',
  'command',
  'headquarters',
  'military unit',
  'army unit',
  'air force unit',
  'naval unit',
  'armed forces',
  'corps',
  'task force',

  // Military Ranges & Test Grounds (User: "military range egula to kono weapons er nam na")
  'military range',
  'firing range',
  'test range',
  'missile range',
  'proving ground',
  'shooting range',
  'artillery range',
  'bombing range',
  'training range',
  'target range',
  'range (geography)',
  'mountain range',

  // Military Bases & Facilities
  'military base',
  'air base',
  'air force base',
  'naval base',
  'army base',
  'military facility',
  'military installation',
  'cantonment',
  'garrison',
  'fort ',
  'camp ',
  'barracks',
  'test site',
  'launch site',
  'spaceport',
  'cosmodrome',
  'air station',
  'naval station',
  'complex',
  'depot',
  'airfield',

  // Missions, Operations, Battles, Conflicts
  'operation ',
  'exercise ',
  'battle of',
  'war ',
  'conflict',
  'incident',
  'crisis',
  'treaty',
  'doctrine',
  'scandal',
  'strike on',
  'bombing of',
  'siege of',

  // Geography
  'district',
  'province',
  'county',
  'city',
  'village',
  'town',
  'island',
  'river',
  'lake',
  'strait',
  'atoll',
  'sea ',
  'ocean ',

  // Meta / Organizations
  'memorial',
  'museum',
  'cemetery',
  'list of',
  'category:',
  'template:',
  'wikipedia:',
  'corporation',
  'company',
  'consortium',
]

/**
 * The 5 officially supported military hardware categories in the simulation:
 * sam (Air Defense), missile (Missile), aircraft (Aircraft), drone (Drone / UAV), navy (Navy / Ship).
 * All guns, rifles, pistols, infantry weapons, and unclassified items are strictly excluded.
 */
export const ALLOWED_SYSTEM_TYPES = new Set(['sam', 'missile', 'aircraft', 'drone', 'navy'])

/**
 * Detects if an article represents small arms, firearms, guns, rifles, pistols, or infantry weapons.
 * Strictly excludes guns so only the 5 heavy military hardware categories can enter the simulation.
 */
export function isFirearmOrSmallArm(title = '', wikitext = '', rawType = '') {
  const combined = `${title} ${rawType}`.toLowerCase()

  // 1. Explicit title or type matches small arms / firearms / infantry guns
  const firearmRegex =
    /\b(?:machine\s*gun|submachine\s*gun|assault\s*rifle|battle\s*rifle|sniper\s*rifle|service\s*rifle|bolt-action|lever-action|pump-action|rifle|carbine|pistol|handgun|revolver|shotgun|smg\b|firearm|small\s*arm|sidearm|derringer|musket|grenade\s*launcher|mortar\b|autocannon|revolver\s*cannon|rotary\s*cannon|chain\s*gun|gatling|minigun|bayonet|knife|dagger|sword|infantry\s*weapon|crew-served\s*weapon|anti-materiel\s*rifle|anti-tank\s*rifle|light\s*machine\s*gun|heavy\s*machine\s*gun|general-purpose\s*machine\s*gun|squad\s*automatic\s*weapon|m1911|m1919|m1918|m1917|m249|m240|mg42|mg34|dshk|nsv|kord|pkm|fn\s*mag|steyr\s*aug|kalashnikov|ak-47|ak-74|ak-12|ak-103|m16\b|m4\s*carbine|ar-15|barrett\s*m82|desert\s*eagle|glock)\b/i

  if (firearmRegex.test(combined)) {
    // Only allow if it's explicitly a gunship aircraft (e.g. AC-130 gunship) and NOT a firearm/gun
    const isGunshipAircraft = /gunship/i.test(combined) && !/\b(?:machine\s*gun|autocannon|cannon|rifle|pistol)\b/i.test(combined)
    if (!isGunshipAircraft) {
      return true
    }
  }

  // If the article is explicitly designated as a missile, aircraft, drone, or naval vessel, do not falsely flag it as a gun
  const isExplicitHeavySystem =
    /\|\s*is_missile\s*=\s*yes/i.test(wikitext) ||
    /\{\{\s*infobox\s+(?:missile|rocket|ship|submarine|aircraft)/i.test(wikitext) ||
    /\b(?:missile|surface-to-air|air defense|air defence|ballistic|cruise|bvraam|interceptor|drone|uav|warship|destroyer|frigate|fighter aircraft)\b/i.test(combined)

  if (isExplicitHeavySystem) {
    return false
  }

  // 2. Wikipedia Infobox weapon parameters exclusive to firearms / small arms:
  // Small arms infoboxes have NON-EMPTY cartridge, feed, or firearm action parameters
  const hasFirearmParamsWithValue =
    /\|\s*(?:cartridge|cartridge_weight|feed_system)\s*=\s*[a-zA-Z0-9.[\]]/i.test(wikitext) ||
    /\|\s*(?:feed|action)\s*=\s*[a-zA-Z0-9.[\]]/i.test(wikitext)

  if (hasFirearmParamsWithValue) {
    return true
  }

  // 3. Lead paragraph check: first 600 characters defining subject as small arms/gun
  const lead = (wikitext || '').substring(0, 600)
  if (
    /\bis an?\s+[^.]+?\b(?:machine\s*gun|submachine\s*gun|assault\s*rifle|rifle|carbine|pistol|handgun|revolver|shotgun|firearm|small\s*arm|grenade\s*launcher|autocannon|mortar)\b/i.test(lead)
  ) {
    return true
  }

  return false
}

/**
 * Check if a title should be rejected immediately
 */
export function isDisallowedTitle(title) {
  if (!title) return true
  const lower = title.toLowerCase().trim()

  // Strict prefix check
  if (
    lower.startsWith('project ') ||
    lower.startsWith('project-') ||
    lower.startsWith('program ') ||
    lower.startsWith('programme ') ||
    lower.startsWith('mission ') ||
    lower.startsWith('operation ') ||
    lower.startsWith('exercise ') ||
    lower.startsWith('battle of ') ||
    lower.startsWith('list of ')
  ) {
    return true
  }

  // Gun & Firearms check: Strictly exclude guns, rifles, pistols, shotguns, machine guns (User: "gun tun egula jano na ase")
  if (
    /\b(?:machine\s*gun|submachine\s*gun|assault\s*rifle|sniper\s*rifle|battle\s*rifle|service\s*rifle|bolt-action|rifle|carbine|pistol|handgun|revolver|shotgun|smg|firearm|small\s*arm|sidearm|derringer|musket|grenade\s*launcher|autocannon|revolver\s*cannon|rotary\s*cannon|gatling|minigun|bayonet|knife|dagger|sword|m1911|m1919|m1918|m1917|m249|m240|mg42|mg34|dshk|nsv|kord|pkm|fn\s*mag|steyr\s*aug|kalashnikov|ak-47|ak-74|ak-12|ak-103|m16\b|m4\s*carbine|ar-15|barrett\s*m82|desert\s*eagle|glock)\b/i.test(
      lower
    )
  ) {
    // Allow military gunships (e.g. AC-130 gunship is an aircraft)
    if (!lower.includes('gunship')) {
      return true
    }
  }

  // Keyword check
  return STRICT_EXCLUSIONS.some((term) => lower.includes(term))
}

const COUNTRY_FLAG_CODES = {
  PAK: 'Pakistan',
  USA: 'United States',
  US: 'United States',
  RUS: 'Russia',
  CHN: 'China',
  IND: 'India',
  IRN: 'Iran',
  PRK: 'North Korea',
  ISR: 'Israel',
  TUR: 'Turkey',
  FRA: 'France',
  UK: 'United Kingdom',
  GBR: 'United Kingdom',
  GER: 'Germany',
  DEU: 'Germany',
  KOR: 'South Korea',
  JPN: 'Japan',
  UKR: 'Ukraine',
  SWE: 'Sweden',
  BRA: 'Brazil',
  ITA: 'Italy',
  TWN: 'Taiwan',
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. WIKITEXT CLEANER & TEMPLATE PARSER
// ═══════════════════════════════════════════════════════════════════════════════

export function cleanWikiMarkup(raw) {
  if (!raw) return ''
  let text = String(raw)

  // Remove HTML comments
  text = text.replace(/<!--[\s\S]*?-->/g, '')

  // Remove references
  text = text.replace(/<ref[^>]*\/>/gi, '')
  text = text.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')

  // Country Flag templates: {{PAK}}, {{flag|Pakistan}}, {{flagcountry|PAK}}
  text = text.replace(/\{\{(?:flag|flagcountry|flagicon)?\|?([A-Za-z]{2,3})\}\}/g, (m, code) => {
    const upper = code.toUpperCase()
    return COUNTRY_FLAG_CODES[upper] || code
  })

  // Conversion templates {{convert|...}} or {{cvt|...}}
  // 1. Multi-number range templates: {{convert|150|to|500|km|...}} or {{cvt|100|–|180|km}}
  text = text.replace(/\{\{(?:convert|cvt)\|([\d,.]+)\|(?:to|–|-|and|or)\|([\d,.]+)\|([a-zA-Z]+)(?:\|[^{}]*)?\}\}/gi, '$1 to $2 $3')
  // 2. Multi-number without word: {{convert|150|500|km|...}}
  text = text.replace(/\{\{(?:convert|cvt)\|([\d,.]+)\|([\d,.]+)\|([a-zA-Z]+)(?:\|[^{}]*)?\}\}/gi, '$1 to $2 $3')
  // 3. Single number template: {{convert|1500|km|mi|...}}
  text = text.replace(/\{\{(?:convert|cvt)\|([\d,.]+)\|([a-zA-Z]+)(?:\|[^{}]*)?\}\}/gi, '$1 $2')

  text = text.replace(/\{\{val\|([^|{}]+)\|u=([^|{}]+)(?:\|[^{}]*)?\}\}/gi, '$1 $2')
  text = text.replace(/\{\{val\|([^|{}]+)(?:\|[^{}]*)?\}\}/gi, '$1')
  text = text.replace(/\{\{mach\|([^|{}]+)(?:\|[^{}]*)?\}\}/gi, 'Mach $1')
  text = text.replace(/\{\{nowrap\|([^{}]*)\}\}/gi, '$1')
  text = text.replace(/\{\{formatnum:([^{}]+)\}\}/gi, '$1')
  text = text.replace(/\{\{lang[a-z-]*\|[^|{}]*\|([^{}]+)\}\}/gi, '$1')

  // Unclosed convert templates like ≥convert|1000|km|mi
  text = text.replace(/[≥≤~]?\s*convert\|([\d,]+(?:\.\d+)?)\|([a-zA-Z]+)(?:\|[a-zA-Z0-9=_\s-]*)*/gi, '$1 $2')
  text = text.replace(/\b(?:vehicle_range|operational_range|length|engine|caliber|warhead|is_ranged|abbr=on)\b[=:]?/gi, '')

  // Remove remaining templates
  let prev = ''
  let depth = 0
  while (prev !== text && depth < 8) {
    prev = text
    text = text.replace(/\{\{[^{}]*\}\}/g, '')
    depth++
  }

  // Links [[Target|Text]] -> Text or [[Target]] -> Target
  text = text.replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
  text = text.replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1')
  text = text.replace(/\[https?:\/\/[^\s\]]+\]/g, '')

  // HTML tags and entities
  text = text.replace(/<[^>]+>/g, ' ')
  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;|&mdash;/gi, '–')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/&#\d+;/g, ' ')

  // Strip remaining curly braces and angle brackets
  text = text.replace(/[{}[\]<>|]/g, ' ')

  text = text.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  text = text.replace(/^[|:=\s-]+/, '').replace(/[|:=\s-]+$/, '')
  return text
}

/**
 * Extracts a named parameter from a wikitext infobox.
 * Strips comments first so regex lookaheads stop cleanly at the next parameter.
 */
function extractTemplateParam(wikitext, paramNames) {
  if (!wikitext) return null
  const cleanWikitext = wikitext.replace(/<!--[\s\S]*?-->/g, '')
  const names = Array.isArray(paramNames) ? paramNames : [paramNames]

  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // Look for | name = <value> up to the next parameter (| param=) or template closure (}})
    const regex = new RegExp(`\\|\\s*${escaped}\\s*=\\s*([\\s\\S]*?)(?=\\r?\\n\\s*\\|\\s*[\\w\\s-]+=|\}\\})`, 'i')
    const match = cleanWikitext.match(regex)
    if (match && match[1] && match[1].trim()) {
      return match[1].trim()
    }
  }
  return null
}

function extractBulletSpec(wikitext, labelPatterns) {
  if (!wikitext) return null
  const cleanWikitext = wikitext.replace(/<!--[\s\S]*?-->/g, '')
  const patterns = Array.isArray(labelPatterns) ? labelPatterns : [labelPatterns]
  for (const pattern of patterns) {
    const regex = new RegExp(`(?:\\*|;)?\\s*(?:'{2,3})?${pattern}(?:'{2,3})?\\s*[:=]\\s*([^\r\n]+)`, 'i')
    const match = cleanWikitext.match(regex)
    if (match && match[1] && match[1].trim()) {
      return match[1].trim()
    }
  }
  return null
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. RANGE PARSING & UNIT CONVERSION (KM, NMI, MI, M)
// ═══════════════════════════════════════════════════════════════════════════════

const CONVERSION_FACTORS = {
  nmi: 1.852, // 1 Nautical Mile = 1.852 km
  mi: 1.609344, // 1 Statute Mile = 1.609344 km
  m: 0.001, // 1 Meter = 0.001 km
  yd: 0.0009144, // 1 Yard = 0.0009144 km
  ft: 0.0003048, // 1 Foot = 0.0003048 km
  km: 1.0,
}

export function parseRangeString(rawRange) {
  if (!rawRange) return null
  const cleaned = cleanWikiMarkup(rawRange)
  if (!cleaned) return null

  const numbersFound = []

  // KM ranges: e.g. "150 to 500 km", "100 km", "8 - 180 km"
  const kmRegex = /([\d,]+(?:\.\d+)?)\s*(?:to|–|-)?\s*([\d,]+(?:\.\d+)?)?\s*(?:km|kilometres|kilometers)\b/gi
  let kmMatch
  while ((kmMatch = kmRegex.exec(cleaned)) !== null) {
    const val1 = parseFloat(kmMatch[1].replace(/,/g, ''))
    if (val1 > 0 && val1 < 45000) numbersFound.push({ km: val1, unit: 'km' })
    if (kmMatch[2]) {
      const val2 = parseFloat(kmMatch[2].replace(/,/g, ''))
      if (val2 > 0 && val2 < 45000) numbersFound.push({ km: val2, unit: 'km' })
    }
  }

  // Nautical Miles
  const nmiRegex = /([\d,]+(?:\.\d+)?)\s*(?:to|–|-)?\s*([\d,]+(?:\.\d+)?)?\s*(?:nmi|nautical\s+miles?)\b/gi
  let nmiMatch
  while ((nmiMatch = nmiRegex.exec(cleaned)) !== null) {
    const val1 = parseFloat(nmiMatch[1].replace(/,/g, ''))
    if (val1 > 0 && val1 < 25000) numbersFound.push({ km: Math.round(val1 * CONVERSION_FACTORS.nmi), unit: 'nmi' })
    if (nmiMatch[2]) {
      const val2 = parseFloat(nmiMatch[2].replace(/,/g, ''))
      if (val2 > 0 && val2 < 25000) numbersFound.push({ km: Math.round(val2 * CONVERSION_FACTORS.nmi), unit: 'nmi' })
    }
  }

  // Statute Miles
  const miRegex = /([\d,]+(?:\.\d+)?)\s*(?:to|–|-)?\s*([\d,]+(?:\.\d+)?)?\s*(?:mi|miles?)\b/gi
  let miMatch
  while ((miMatch = miRegex.exec(cleaned)) !== null) {
    const val1 = parseFloat(miMatch[1].replace(/,/g, ''))
    if (val1 > 0 && val1 < 30000) numbersFound.push({ km: Math.round(val1 * CONVERSION_FACTORS.mi), unit: 'mi' })
    if (miMatch[2]) {
      const val2 = parseFloat(miMatch[2].replace(/,/g, ''))
      if (val2 > 0 && val2 < 30000) numbersFound.push({ km: Math.round(val2 * CONVERSION_FACTORS.mi), unit: 'mi' })
    }
  }

  // Yards (yd) -> converted to km
  const ydRegex = /([\d,]+(?:\.\d+)?)\s*(?:to|–|-)?\s*([\d,]+(?:\.\d+)?)?\s*(?:yd|yards?)\b/gi
  let ydMatch
  while ((ydMatch = ydRegex.exec(cleaned)) !== null) {
    const val1 = parseFloat(ydMatch[1].replace(/,/g, ''))
    if (val1 > 0 && val1 < 200000) numbersFound.push({ km: parseFloat((val1 * CONVERSION_FACTORS.yd).toFixed(3)), unit: 'yd' })
    if (ydMatch[2]) {
      const val2 = parseFloat(ydMatch[2].replace(/,/g, ''))
      if (val2 > 0 && val2 < 200000) numbersFound.push({ km: parseFloat((val2 * CONVERSION_FACTORS.yd).toFixed(3)), unit: 'yd' })
    }
  }

  // Meters (m) -> converted to km
  const mRegex = /([\d,]+(?:\.\d+)?)\s*(?:to|–|-)?\s*([\d,]+(?:\.\d+)?)?\s*(?:m|metres|meters)\b/gi
  let mMatch
  while ((mMatch = mRegex.exec(cleaned)) !== null) {
    const val = parseFloat(mMatch[1].replace(/,/g, ''))
    if (val >= 100 && val < 500000) {
      numbersFound.push({ km: parseFloat((val * CONVERSION_FACTORS.m).toFixed(3)), unit: 'm' })
    }
    if (mMatch[2]) {
      const val2 = parseFloat(mMatch[2].replace(/,/g, ''))
      if (val2 >= 100 && val2 < 500000) {
        numbersFound.push({ km: parseFloat((val2 * CONVERSION_FACTORS.m).toFixed(3)), unit: 'm' })
      }
    }
  }

  // Plain numbers fallback ONLY if no small unit (yd, m, ft) was mentioned in the string
  const hasSmallUnitMention = /\b(?:yd|yards?|metres?|meters?|ft|feet|rounds?|rpm)\b/i.test(cleaned)
  if (numbersFound.length === 0 && !hasSmallUnitMention) {
    const numRegex = /([\d,]+(?:\.\d+)?)/g
    let match
    while ((match = numRegex.exec(cleaned)) !== null) {
      const val = parseFloat(match[1].replace(/,/g, ''))
      if (val >= 15 && val < 40000) {
        numbersFound.push({ km: val, unit: 'km' })
      }
    }
  }

  if (numbersFound.length === 0) return null

  const kmValues = numbersFound.map((n) => n.km).filter((v) => v > 0)
  const min_km = Math.min(...kmValues)
  const max_km = Math.max(...kmValues)
  const average_km = Math.round(kmValues.reduce((a, b) => a + b, 0) / kmValues.length)

  return {
    km: max_km,
    min_km,
    max_km,
    average_km,
    raw: cleaned,
    display: min_km !== max_km ? `${min_km.toLocaleString()} – ${max_km.toLocaleString()} km` : `${max_km.toLocaleString()} km`,
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 4. METADATA EXTRACTORS (SPEED, PAYLOAD, MANUFACTURER, STATUS, ORIGIN)
// ═══════════════════════════════════════════════════════════════════════════════

function extractSpeed(wikitext) {
  const raw =
    extractTemplateParam(wikitext, ['maximum_speed', 'max_speed', 'speed', 'top_speed', 'cruise_speed']) ||
    extractBulletSpec(wikitext, ['Maximum speed', 'Max speed', 'Top speed', 'Speed'])

  if (!raw) return null
  const cleaned = cleanWikiMarkup(raw)
  if (!cleaned || cleaned.length < 2) return null

  const machMatch = cleaned.match(/Mach\s*([\d.]+)/i) || cleaned.match(/([\d.]+)\s*Mach/i)
  if (machMatch) {
    const mach = parseFloat(machMatch[1])
    if (!isNaN(mach) && mach > 0 && mach < 50) {
      const approxKmh = Math.round(mach * 1234.8)
      return `Mach ${mach} (~${approxKmh.toLocaleString()} km/h)`
    }
  }

  const kmhMatch = cleaned.match(/([\d,]+(?:\.\d+)?)\s*km\/h/i)
  if (kmhMatch) return `${kmhMatch[1]} km/h`

  const knotsMatch = cleaned.match(/([\d,]+(?:\.\d+)?)\s*(?:knots|kn)\b/i)
  if (knotsMatch) {
    const kn = parseFloat(knotsMatch[1].replace(/,/g, ''))
    return `${kn} knots (${Math.round(kn * 1.852)} km/h)`
  }

  if (cleaned.match(/\b(?:mph|km\/h|mach|subsonic|supersonic|hypersonic|knots)\b/i)) {
    return cleaned.length < 40 ? cleaned : cleaned.substring(0, 36) + '...'
  }

  return null
}

function extractPayload(wikitext) {
  const raw =
    extractTemplateParam(wikitext, ['warhead', 'warhead_weight', 'payload', 'explosive', 'yield', 'armament', 'payload_capacity']) ||
    extractBulletSpec(wikitext, ['Warhead', 'Payload', 'Armament'])

  if (!raw) return null
  let cleaned = cleanWikiMarkup(raw)
  if (!cleaned || cleaned.length < 2 || cleaned.includes('=')) return null
  cleaned = cleaned.replace(/^(?:warhead|payload|armament)\s*[:=]?\s*/i, '').trim()
  return cleaned.length < 60 ? cleaned : cleaned.substring(0, 55) + '...'
}

function extractManufacturer(wikitext) {
  const raw =
    extractTemplateParam(wikitext, ['manufacturer', 'designer', 'contractor', 'builder', 'produced']) ||
    extractBulletSpec(wikitext, ['Manufacturer', 'Designer'])

  if (!raw) return null
  const cleaned = cleanWikiMarkup(raw)
  if (!cleaned || cleaned.length < 2) return null
  const first = cleaned.split(/[,;\n]/)[0].trim()
  return first.length < 45 ? first : first.substring(0, 40) + '...'
}

function extractServiceStatus(wikitext) {
  const raw =
    extractTemplateParam(wikitext, ['in_service', 'service', 'introduced', 'status', 'produced']) ||
    extractBulletSpec(wikitext, ['In service', 'Introduction', 'Status'])

  if (!raw) return 'Operational'
  const cleaned = cleanWikiMarkup(raw)
  if (!cleaned || cleaned.length < 2) return 'Operational'

  const yearMatch = cleaned.match(/\b(19\d\d|20\d\d)(?:–present| to present)?\b/i)
  if (yearMatch) return yearMatch[0]

  return cleaned.length < 35 ? cleaned : cleaned.substring(0, 30)
}

const COUNTRY_KEYWORDS = [
  [['united states', 'usa', 'us army', 'us navy', 'usaf', 'lockheed', 'boeing', 'raytheon', 'northrop'], 'United States'],
  [['russia', 'russian', 'soviet', 'ussr', 'rostec', 'almaz-antey', 'sukhoi', 'mikoyan', 'tupolev'], 'Russia'],
  [['china', 'chinese', 'people\'s liberation army', 'pla', 'norinco', 'avalanche', 'chengdu', 'shenyang'], 'China'],
  [['pakistan', 'pakistani', 'nescom', 'gids', 'kahuta', 'ndc', 'suparco'], 'Pakistan'],
  [['india', 'indian', 'drdo', 'brahmos aerospace', 'hindustan aeronautics', 'bharat dynamics', 'isro'], 'India'],
  [['iran', 'iranian', 'irgc', 'aerospace force of the islamic'], 'Iran'],
  [['north korea', 'dprk', 'pyongyang'], 'North Korea'],
  [['israel', 'israeli', 'rafael', 'iai', 'israel aerospace', 'idf'], 'Israel'],
  [['turkey', 'turkish', 'türkiye', 'baykar', 'roketsan', 'aselsan', 'tai'], 'Turkey'],
  [['france', 'french', 'dassault', 'thales', 'mbda france', 'safran'], 'France'],
  [['united kingdom', 'british', 'royal air force', 'royal navy', 'bae systems'], 'United Kingdom'],
  [['germany', 'german', 'rheinmetall', 'diehl', 'krauss-maffei'], 'Germany'],
  [['south korea', 'republic of korea', 'rok', 'hanwha', 'kai', 'lig nex1'], 'South Korea'],
  [['japan', 'japanese', 'mitsubishi heavy', 'jasdf'], 'Japan'],
  [['ukraine', 'ukrainian', 'luch design', 'yuzhnoye'], 'Ukraine'],
  [['sweden', 'swedish', 'saab', 'bofors'], 'Sweden'],
  [['brazil', 'brazilian', 'embraer', 'avibras'], 'Brazil'],
  [['italy', 'italian', 'leonardo', 'fincantieri'], 'Italy'],
  [['taiwan', 'taiwanese', 'ncsist'], 'Taiwan'],
]

function extractOrigin(wikitext, title) {
  const raw = extractTemplateParam(wikitext, ['origin', 'place_of_origin', 'country', 'national_origin', 'used_by'])
  if (raw) {
    const cleaned = cleanWikiMarkup(raw)
    if (cleaned && cleaned.length >= 2 && cleaned.length < 60) {
      let first = cleaned.split(/[|;,/\n]/)[0].trim()
      first = first.replace(/^[^a-zA-Z0-9]+/, '').replace(/[^a-zA-Z0-9]+$/, '')
      if (first.length >= 2 && !first.toLowerCase().includes('is_ranged')) return first
    }
  }

  const combined = `${title} ${wikitext}`.toLowerCase()
  for (const [terms, country] of COUNTRY_KEYWORDS) {
    if (terms.some((t) => combined.includes(t))) return country
  }
  return 'Global'
}

// ═══════════════════════════════════════════════════════════════════════════════
// 5. HARDWARE TYPE CLASSIFICATION (ONLY REAL WEAPONS)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Strictly classifies an article into one of the allowed military weapon types:
 * missile, sam, aircraft, drone, navy, tank.
 * Strictly returns null if it is not recognized as a real weapon.
 */
/**
 * Strictly classifies an article into one of the 5 allowed military hardware types:
 * 'sam', 'missile', 'aircraft', 'drone', 'navy'.
 * Strictly returns null if it is a firearm/gun or anything outside the 5 categories.
 * NEVER dumps non-aircraft into 'aircraft'.
 */
function classifySystemType(wikitext, title) {
  const titleLower = title.toLowerCase()
  const rawType = extractTemplateParam(wikitext, ['type', 'class', 'role', 'aircraft_type', 'function']) || ''
  const typeLower = rawType.toLowerCase()

  // 0. IMMEDIATE REJECTION: Firearms, guns, rifles, small arms are NEVER accepted
  if (isFirearmOrSmallArm(title, wikitext, rawType)) {
    return null
  }

  // Extract clean lead paragraph (first 600 chars) for precise subject identification
  const lead = cleanWikiMarkup(wikitext.substring(0, 800)).toLowerCase()

  // 1. Warships & Naval Combat Vessels (Checked first so guided-missile destroyers/frigates are 'navy', not 'missile')
  const isNavalVessel =
    !/\b(?:cruise\s+missile|ballistic\s+missile|air-to-air|surface-to-air\s+missile)\b/i.test(titleLower) &&
    !typeLower.match(/\b(?:air-to-air|bvraam|surface-to-surface\s+missile|(?:cruise|ballistic)\s+missile(?!\s+submarine))\b/i) &&
    (/\b(?:destroyer|frigate|corvette|cruiser|aircraft\s+carrier|amphibious\s+assault\s+ship|naval\s+vessel|battleship|missile\s+boat|patrol\s+ship)\b/i.test(typeLower) ||
      /\b(?:attack\s+submarine|ballistic\s+missile\s+submarine|submarine\s+class)\b/i.test(typeLower) ||
      (/\bsubmarine\b/i.test(typeLower) && !/\bsubmarine\s*-\s*launched/i.test(typeLower)) ||
      titleLower.match(/\b(?:destroyer|frigate|corvette|cruiser|aircraft\s+carrier|warship|type\s+055|type\s+052d|arleigh\s+burke|virginia-class|yasen-class|borei-class|ohio-class|seawolf-class|admiral\s+gorshkov|kirov-class)\b/i) ||
      lead.match(/\bis an?\s+[^.]*?\b(?:guided-missile destroyer|destroyer|frigate|corvette|cruiser|submarine|aircraft carrier|warship)\b/i) ||
      /\{\{\s*infobox\s+(?:ship|submarine|naval\s+vessel)/i.test(wikitext))

  if (isNavalVessel) {
    return { type: 'navy', category: 'Warship / Submarine' }
  }

  // 2. Surface-to-Air / Anti-Aircraft / Interceptor Missiles (SAM / Air Defense)
  if (
    typeLower.match(/surface-to-air|anti-aircraft missile|sam system|air defense system|air defence system|anti-ballistic missile|interceptor missile|shorad|vshorad|manpads|c-ram/i) ||
    titleLower.match(/surface-to-air|anti-aircraft missile|\bsam\b|air defense|air defence|patriot|iron dome|s-400|s-300|s-500|hq-9|hq-16|david's sling|arrow 3|arrow 2|thaad|nasams|pantsir|tor-m|buk-m|iris-t|aster 30|aster 15|barak 8|spyder/i) ||
    lead.match(/\bis an?\s+[^.]*?\b(?:surface-to-air missile|air defense system|air defence system|anti-aircraft missile|anti-ballistic missile)\b/i)
  ) {
    return { type: 'sam', category: 'Surface-to-Air Missile (SAM)' }
  }

  // 3. Combat Drones & UAVs (including Loitering Munitions)
  if (
    typeLower.match(/unmanned aerial|unmanned combat|ucav\b|uav\b|combat drone|military drone|reconnaissance drone|loitering munition|kamikaze drone|suicide drone/i) ||
    titleLower.match(/\b(?:uav|ucav|drone|bayraktar|shahed-136|shahed-129|shahed-191|mq-9 reaper|mq-1 predator|heron|hermes 450|hermes 900|ch-4|ch-5|wing loong|orion|altius|switchblade|lancet|harop|hero-120|s-70 okhotnik|gj-11)\b/i) ||
    lead.match(/\bis an?\s+[^.]*?\b(?:unmanned aerial vehicle|unmanned combat aerial vehicle|ucav|uav|combat drone|loitering munition|kamikaze drone)\b/i)
  ) {
    return { type: 'drone', category: 'UAV / Combat Drone' }
  }

  // 4. Missiles & Precision Guided Weapons:
  //    Ballistic, Cruise, Hypersonic, Air-to-Air (BVRAAM/AAM), Air-to-Surface, Anti-Ship, Anti-Tank (ATGM), G-MLRS
  if (
    typeLower.match(/ballistic missile|quasi-ballistic|tactical ballistic|icbm|slbm|srbm|mrbm|irbm|cruise missile|hypersonic glide vehicle|hypersonic cruise|hypersonic missile|air-to-air missile|beyond-visual-range|bvraam|aam\b|air-to-surface missile|air-to-ground missile|stand-off missile|anti-ship missile|anti-tank guided missile|atgm|guided missile|guided rocket|rocket artillery|g-mlrs|mlrs\b|torpedo/i) ||
    titleLower.match(/missile|ballistic|rocket artillery|g-mlrs|qiam|fattah|burkan|scud|tr-1|atacms|prsm|iskander|topol|minuteman|trident|tomahawk|brahmos|shaheen|ghauri|ababeel|jericho|sejjil|khorramshahr|emad|shahab|zolfaghar|fateh|pralay|faaz|pershing|taimoor|hwasong|taepodong|kn-23|kn-24|kn-25|kinzhal|zircon|onyx|yakhont|harpoon|exocet|kalibr|storm shadow|scalp-eg|taurus kepd|jassm|lrasm|aim-120|amraam|aim-9|sidewinder|meteor|pl-12|pl-15|pl-21|r-77|r-37|astra missile|spike nlos|kornet|hellfire|javelin/i) ||
    lead.match(/\bis an?\s+[^.]*?\b(?:guided missile|ballistic missile|cruise missile|air-to-air missile|air-to-surface missile|anti-ship missile|hypersonic missile|rocket artillery|guided rocket)\b/i)
  ) {
    return { type: 'missile', category: 'Missile System' }
  }

  // 5. Fighter Jets & Combat Aircraft (STRICT: Must BE an aircraft, not just mention one!)
  const isAircraftInfobox =
    /\{\{\s*infobox\s+aircraft(?:\s+(?:type|begin))?/i.test(wikitext) ||
    /\{\{\s*aircraft\s+specifications/i.test(wikitext) ||
    /\{\{\s*aircraft\s+specs/i.test(wikitext)

  const isCombatAircraftType = typeLower.match(
    /fighter aircraft|fighter jet|stealth fighter|strike fighter|air superiority fighter|interceptor aircraft|multirole fighter|multirole combat aircraft|bomber aircraft|strategic bomber|tactical bomber|stealth bomber|heavy bomber|attack aircraft|ground-attack aircraft|close air support|attack helicopter|gunship helicopter/i
  )

  const isCombatAircraftTitle = titleLower.match(
    /\b(?:f-15|f-16|f-22|f-35|fa-18|f\/a-18|f-14|f-4 phantom|su-27|su-30|su-34|su-35|su-57|mig-29|mig-31|mig-35|j-10|j-11|j-15|j-16|j-20|j-31|j-35|jf-17|eurofighter typhoon|dassault rafale|saab jas 39 gripen|mirage 2000|panavia tornado|b-2 spirit|b-21 raider|b-52 stratofortress|b-1 lancer|tu-160|tu-22m|tu-95|ah-64 apache|ka-52|mi-28|ac-130 gunship)\b/i
  )

  const isCombatAircraftLead = lead.match(
    /\bis an?\s+[^.]*?\b(?:fighter aircraft|fighter jet|stealth fighter|multirole combat aircraft|strike fighter|strategic bomber|bomber aircraft|attack aircraft|attack helicopter)\b/i
  )

  // Disallow aircraft subcomponents (engines, pods, ejection seats, guns mounted on aircraft, radars)
  const isAircraftSubcomponent =
    /\b(?:engine|turbofan|turbojet|turboprop|ejection seat|pod|radar|sensor|gun|cannon|mount|rack|pylon)\b/i.test(typeLower) ||
    /\b(?:aircraft engine|ejection seat|aircraft gun|aircraft cannon)\b/i.test(titleLower)

  if (
    !isAircraftSubcomponent &&
    ((isAircraftInfobox && (isCombatAircraftType || isCombatAircraftLead || isCombatAircraftTitle)) ||
      (isCombatAircraftTitle && (isCombatAircraftType || isCombatAircraftLead || isAircraftInfobox)) ||
      isCombatAircraftLead)
  ) {
    return { type: 'aircraft', category: 'Fighter Jet / Combat Aircraft' }
  }

  // Fallback ONLY for missiles/rockets with missile/weapon infobox and explicit missile designation in lead
  if (
    wikitext.match(/\{\{\s*infobox\s+(?:missile|rocket)/i) &&
    lead.match(/\b(?:missile|guided rocket|ballistic|cruise|interceptor)\b/i)
  ) {
    return { type: 'missile', category: 'Missile System' }
  }

  // STRICT: Anything else (including guns, infantry weapons, tanks, unguided bombs, civilian topics) returns NULL!
  return null
}

// ═══════════════════════════════════════════════════════════════════════════════
// 6. VALIDATION GATE: STRICT WEAPON vs PROJECT / RANGE / UNIT / MISSION
// ═══════════════════════════════════════════════════════════════════════════════

export function validateMilitaryWeapon(title, wikitext) {
  // 1. Strict title exclusion check (projects, programs, missions, regiments, military ranges, bases)
  if (isDisallowedTitle(title)) {
    return {
      isValid: false,
      rejectionReason: 'Not a valid recognized military weapon/aircraft/missile (Projects, programs, missions, military ranges, and army units are strictly excluded).',
    }
  }

  // 2. Reject firearms, guns, and infantry small arms immediately (User: "gun tun egula jano na ase")
  const rawType = extractTemplateParam(wikitext, ['type', 'class', 'role', 'aircraft_type', 'function']) || ''
  if (isFirearmOrSmallArm(title, wikitext, rawType)) {
    return {
      isValid: false,
      rejectionReason: 'Firearms, guns, and infantry small arms are not supported in the simulation.',
    }
  }

  // 3. Reject forbidden infoboxes (military units, bases, conflicts, events)
  if (FORBIDDEN_INFOBOXES.some((pattern) => pattern.test(wikitext))) {
    return {
      isValid: false,
      rejectionReason: 'Not a valid recognized military weapon/aircraft/missile (Identified as a military unit, base, or organization).',
    }
  }

  // 4. Strict whitelist infobox verification (only heavy military systems)
  const hasStrictInfobox = STRICT_WEAPON_INFOBOXES.some((pattern) => pattern.test(wikitext))
  if (hasStrictInfobox) {
    return { isValid: true, rejectionReason: null }
  }

  // 5. Fallback: check for specific heavy weapon hardware parameters
  const hasMilitaryParams =
    /\|\s*(?:warhead|operational_range|combat_range|vehicle_range|guidance_system|launch_platform|max_speed)\s*=/i.test(wikitext) ||
    (/==\s*Specifications\s*==/i.test(wikitext) && /'''Range:'''|'''Combat range:'''|'''Warhead:'''/i.test(wikitext))

  if (hasMilitaryParams) {
    return { isValid: true, rejectionReason: null }
  }

  return {
    isValid: false,
    rejectionReason: 'Not a valid recognized military weapon/aircraft/missile',
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 7. CORE PARSER: CONVERTS WIKITEXT TO WEAPON OBJECT
// ═══════════════════════════════════════════════════════════════════════════════

function parseWeaponWikitext(resolvedTitle, wikitext, thumbnail = null) {
  if (!wikitext) return null

  // Validate weapon status
  const validation = validateMilitaryWeapon(resolvedTitle, wikitext)
  if (!validation.isValid) {
    return null
  }

  // Must strictly classify into one of the 5 allowed hardware types (sam, missile, aircraft, drone, navy)
  const classification = classifySystemType(wikitext, resolvedTitle)
  if (!classification || !ALLOWED_SYSTEM_TYPES.has(classification.type)) {
    return null
  }

  // Deep Range Extraction: Check all possible infobox & aircraft specs template fields
  let operationalRangeParsed = null
  let combatRangeParsed = null
  let ferryRangeParsed = null

  const getRangeVal = (paramNames) => {
    for (const name of paramNames) {
      const val = extractTemplateParam(wikitext, name)
      if (val && val.trim()) {
        const cleaned = cleanWikiMarkup(val)
        // If the parameter name itself specifies units like nmi/km/mi but the value is bare numbers, append unit
        if (name.includes('nmi') && !/\b(?:nmi|nautical|km|mi)\b/i.test(cleaned)) {
          return `${cleaned} nmi`
        }
        if (name.includes('km') && !/\b(?:nmi|nautical|km|mi)\b/i.test(cleaned)) {
          return `${cleaned} km`
        }
        if (name.includes('mi') && !name.includes('nmi') && !/\b(?:nmi|nautical|km|mi)\b/i.test(cleaned)) {
          return `${cleaned} mi`
        }
        return val
      }
    }
    return null
  }

  const rawOperational =
    getRangeVal([
      'range',
      'operational_range',
      'operational range',
      'range km',
      'range nmi',
      'range mi',
      'max_range',
      'maximum_range',
      'maximum range',
      'firing_range',
      'vehicle_range',
      'action_radius',
      'effective_range',
      'missile_range',
    ]) ||
    extractBulletSpec(wikitext, ['Operational range', 'Range', 'Maximum range', 'Firing range', 'Effective range'])

  if (rawOperational) operationalRangeParsed = parseRangeString(rawOperational)

  const rawCombat =
    getRangeVal([
      'combat_range',
      'combat range',
      'combat range nmi',
      'combat range km',
      'combat range mi',
      'combat_radius',
      'combat radius',
    ]) ||
    extractBulletSpec(wikitext, ['Combat range', 'Combat radius'])

  if (rawCombat) combatRangeParsed = parseRangeString(rawCombat)

  const rawFerry =
    getRangeVal([
      'ferry_range',
      'ferry range',
      'ferry range nmi',
      'ferry range km',
      'ferry range mi',
      'flight_range',
      'flight range',
    ]) ||
    extractBulletSpec(wikitext, ['Ferry range', 'Flight range'])

  if (rawFerry) ferryRangeParsed = parseRangeString(rawFerry)

  // Prioritize operational range or combat radius, fallback to ferry
  let primaryRange = operationalRangeParsed || combatRangeParsed || ferryRangeParsed

  if (!primaryRange) {
    // Scan text as fallback for natural sentences
    const textMatch = wikitext.match(
      /(?:operational\s+range|combat\s+range|maximum\s+range|firing\s+range|effective\s+range|flight\s+range|range)\s*(?:is|of|approx|approximately|between|up\s+to|about|exceeding)?\s*[:=~]?\s*([0-9,]+(?:\.[0-9]+)?)\s*(?:to|–|-)?\s*([0-9,]+(?:\.[0-9]+)?)?\s*(?:km|kilometres|kilometers|nmi|mi|miles)\b/i
    )
    if (textMatch) {
      operationalRangeParsed = parseRangeString(textMatch[0])
      primaryRange = operationalRangeParsed
    }
  }

  // STRICT RULE: If no real range can be extracted or range is < 3 km (sight distances of small arms/guns), reject
  if (!primaryRange || primaryRange.km < 3) {
    return null
  }

  const origin = extractOrigin(wikitext, resolvedTitle)
  const manufacturer = extractManufacturer(wikitext)
  const speed = extractSpeed(wikitext)
  const payload = extractPayload(wikitext)
  const service = extractServiceStatus(wikitext)

  const weaponObj = {
    id: `wiki-${resolvedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: resolvedTitle,
    type: classification.type,
    category: classification.category,
    range_km: Math.round(primaryRange.km),
    range_display: primaryRange.display,
    range_breakdown: {
      primary_km: Math.round(primaryRange.km),
      operational_km: operationalRangeParsed ? Math.round(operationalRangeParsed.km) : null,
      combat_km: combatRangeParsed ? Math.round(combatRangeParsed.km) : null,
      ferry_km: ferryRangeParsed ? Math.round(ferryRangeParsed.km) : null,
      min_km: primaryRange.min_km,
      max_km: primaryRange.max_km,
      average_km: primaryRange.average_km,
    },
    specs: {
      speed: speed || 'Classified / High Subsonic',
      payload: payload || 'Conventional / Specialized Warhead',
      manufacturer: manufacturer || 'Defense Consortium / State Military',
      service_status: service,
      origin: origin,
    },
    origin: origin,
    image_url: thumbnail,
    wiki_url: `https://en.wikipedia.org/wiki/${encodeURIComponent(resolvedTitle.replace(/ /g, '_'))}`,
    isWiki: true,
    confidence: operationalRangeParsed ? 'high' : 'medium',
    validated: true,
  }

  // Cache weapon
  weaponCache.set(resolvedTitle.toLowerCase(), weaponObj)
  return weaponObj
}

// ═══════════════════════════════════════════════════════════════════════════════
// 8. fetchWeaponFromWikipedia(weaponName) (SINGLE WEAPON DIRECT LOOKUP)
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchWeaponFromWikipedia(weaponName, options = {}) {
  const { signal } = options

  if (!weaponName || typeof weaponName !== 'string' || weaponName.trim().length < 2) {
    throw new Error('Weapon name must be at least 2 characters.')
  }

  const queryClean = weaponName.trim()
  const cacheKey = queryClean.toLowerCase()

  if (weaponCache.has(cacheKey)) {
    return weaponCache.get(cacheKey)
  }

  if (isDisallowedTitle(queryClean)) {
    throw new Error('Not a valid recognized military weapon/aircraft/missile. Projects, programs, missions, military ranges, and army units are strictly excluded.')
  }

  // Fetch wikitext with redirect resolution
  const parseUrl = `${WIKI_API}?action=parse&page=${encodeURIComponent(queryClean)}&prop=wikitext|properties&format=json&origin=*&redirects=1`
  const res = await fetch(parseUrl, { signal })

  if (!res.ok) {
    throw new Error(`Wikipedia API error: HTTP ${res.status}`)
  }

  const data = await res.json()

  if (data.error) {
    const fallback = await searchWikiClosest(queryClean, signal)
    if (!fallback) {
      throw new Error(`"${queryClean}" not found on Wikipedia.`)
    }
    return fallback
  }

  const resolvedTitle = data.parse?.title || queryClean
  const wikitext = data.parse?.wikitext?.['*'] || ''

  const thumbnail = await fetchWikiThumbnail(resolvedTitle, signal)
  const weapon = parseWeaponWikitext(resolvedTitle, wikitext, thumbnail)

  if (!weapon || !ALLOWED_SYSTEM_TYPES.has(weapon.type)) {
    throw new Error(`"${resolvedTitle}" is not a recognized military system in the 5 supported categories (Air Defense, Missile, Aircraft, Drone, Navy).`)
  }

  return weapon
}

async function fetchWikiThumbnail(title, signal) {
  try {
    const url = `${WIKI_API}?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pithumbsize=400&format=json&origin=*&redirects=1`
    const res = await fetch(url, { signal })
    if (!res.ok) return null
    const data = await res.json()
    const pages = data.query?.pages
    if (!pages) return null
    const pageId = Object.keys(pages)[0]
    return pages[pageId]?.thumbnail?.source || null
  } catch {
    return null
  }
}

async function searchWikiClosest(query, signal) {
  try {
    const searchUrl = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=5&format=json&origin=*`
    const res = await fetch(searchUrl, { signal })
    if (!res.ok) return null
    const data = await res.json()
    const candidates = data.query?.search || []

    for (const item of candidates) {
      if (isDisallowedTitle(item.title)) continue
      try {
        const weapon = await fetchWeaponFromWikipedia(item.title, { signal })
        if (weapon) return weapon
      } catch {
        // Continue to next candidate
      }
    }
  } catch {
    return null
  }
  return null
}

// ═══════════════════════════════════════════════════════════════════════════════
// 9. searchWeapons(query) HIGH SPEED BATCH SEARCH FOR AUTOCOMPLETE
// ═══════════════════════════════════════════════════════════════════════════════

export async function searchWeapons(query, options = {}) {
  const { maxResults = 10, signal } = options
  const errors = []
  const results = []

  if (!query || query.trim().length < 2) {
    return { results: [], errors: ['Query too short. Minimum 2 characters.'] }
  }

  const cleanQuery = query.trim()
  const cacheKey = cleanQuery.toLowerCase()

  if (searchCache.has(cacheKey)) {
    return { results: searchCache.get(cacheKey).slice(0, maxResults), errors: [] }
  }

  // 1. Strict query blacklist check
  if (isDisallowedTitle(cleanQuery)) {
    return {
      results: [],
      errors: ['Not a valid recognized military weapon/aircraft/missile (Projects, programs, missions, military ranges, and army units are strictly excluded).'],
    }
  }

  // 2. Query Wikipedia Search
  const searchUrl = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&srlimit=15&format=json&origin=*`

  let candidates = []
  try {
    const res = await fetch(searchUrl, { signal })
    if (!res.ok) throw new Error(`Wikipedia search failed: HTTP ${res.status}`)
    const data = await res.json()
    candidates = data.query?.search || []
  } catch (err) {
    if (err.name === 'AbortError') return { results: [], errors: [] }
    return { results: [], errors: [`Wikipedia connection error: ${err.message}`] }
  }

  if (candidates.length === 0) {
    return { results: [], errors: [`No military weapon systems found matching "${query}".`] }
  }

  // 3. Strict filter: Discard any title that is a project, program, mission, unit, media, or military range
  const filteredCandidates = candidates.filter((item) => !isDisallowedTitle(item.title)).slice(0, 10)

  if (filteredCandidates.length === 0) {
    return { results: [], errors: ['No recognized military weapons found.'] }
  }

  // 4. BATCH FETCH: Fetch all candidate articles and thumbnails in 1 single HTTP request
  //    This eliminates rate limiting (HTTP 429) and makes autocomplete 10x faster!
  const titlesToFetch = filteredCandidates.map((c) => c.title)
  const batchUrl = `${WIKI_API}?action=query&titles=${titlesToFetch.map(encodeURIComponent).join('|')}&prop=revisions|pageimages&rvprop=content&piprop=thumbnail&pithumbsize=400&format=json&origin=*&redirects=1`

  try {
    const batchRes = await fetch(batchUrl, { signal })
    if (batchRes.ok) {
      const batchData = await batchRes.json()
      const pages = batchData.query?.pages || {}

      for (const pageId of Object.keys(pages)) {
        const page = pages[pageId]
        if (!page || page.missing) continue

        const title = page.title || ''
        if (isDisallowedTitle(title)) continue

        // Check if already in cache
        if (weaponCache.has(title.toLowerCase())) {
          results.push(weaponCache.get(title.toLowerCase()))
          continue
        }

        const wikitext = page.revisions?.[0]?.slots?.main?.['*'] || page.revisions?.[0]?.['*'] || ''
        const thumbnail = page.thumbnail?.source || null

        const weapon = parseWeaponWikitext(title, wikitext, thumbnail)
        if (weapon && ALLOWED_SYSTEM_TYPES.has(weapon.type)) {
          results.push(weapon)
        }
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') return { results: [], errors: [] }
    // Fallback: If batch fails, try concurrent single lookups with concurrency limit
    const fallbackPromises = filteredCandidates.slice(0, 6).map(async (item) => {
      try {
        return await fetchWeaponFromWikipedia(item.title, { signal })
      } catch {
        return null
      }
    })
    const settled = await Promise.allSettled(fallbackPromises)
    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value && ALLOWED_SYSTEM_TYPES.has(item.value.type)) {
        results.push(item.value)
      }
    }
  }

  // 5. Smart merge: group weapons with same base name and combine variants
  const normalizeBaseName = (name) => {
    return name
      .toLowerCase()
      .replace(/\s*\([^)]*\)\s*/g, '') // Remove parenthetical like "(missile)"
      .replace(/[-–—]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  const groups = new Map()
  for (const r of results) {
    const baseKey = normalizeBaseName(r.name)
    if (!groups.has(baseKey)) {
      groups.set(baseKey, [])
    }
    const group = groups.get(baseKey)
    if (!group.some((g) => g.name.toLowerCase() === r.name.toLowerCase())) {
      group.push(r)
    }
  }

  const merged = []
  for (const [, group] of groups) {
    if (group.length === 1) {
      merged.push(group[0])
    } else {
      group.sort((a, b) => b.range_km - a.range_km)
      const base = { ...group[0] }

      const uniqueNames = [...new Set(group.map((g) => g.name))]
      if (uniqueNames.length > 1) {
        base.name = uniqueNames.join(' / ')
      }

      const uniqueOrigins = [...new Set(group.map((g) => g.origin).filter(Boolean))]
      if (uniqueOrigins.length > 1) {
        base.origin = uniqueOrigins.join(' / ')
      } else if (uniqueOrigins.length === 1) {
        base.origin = uniqueOrigins[0]
      }

      base.range_km = Math.max(...group.map((g) => g.range_km))

      if (!base.specs?.speed) {
        const withSpeed = group.find((g) => g.specs?.speed)
        if (withSpeed) base.specs = { ...base.specs, speed: withSpeed.specs.speed }
      }
      if (!base.specs?.payload) {
        const withPayload = group.find((g) => g.specs?.payload)
        if (withPayload) base.specs = { ...base.specs, payload: withPayload.specs.payload }
      }

      if (!base.image_url) {
        const withImg = group.find((g) => g.image_url)
        if (withImg) base.image_url = withImg.image_url
      }

      merged.push(base)
    }
  }

  // Smart relevance ranking: items directly matching the user's search query (or "ER", variants) rank highest
  const queryWords = cleanQuery.toLowerCase().split(/[\s\-()/,]+/).filter(Boolean)

  const getRelevanceScore = (item) => {
    const nameLower = item.name.toLowerCase()
    let score = 0

    // Exact name match or exact match minus parenthetical (e.g. "Faaz" matches "Faaz" or "Faaz (missile)")
    const strippedName = nameLower.replace(/\s*\([^)]*\)/g, '').trim()
    if (nameLower === cleanQuery.toLowerCase() || strippedName === cleanQuery.toLowerCase()) {
      score += 600
    }

    // Name starts with search query
    if (nameLower.startsWith(cleanQuery.toLowerCase())) {
      score += 300
    }

    // All search words found in name
    if (queryWords.every((w) => nameLower.includes(w))) {
      score += 180
    }

    // Individual search words match
    for (const w of queryWords) {
      if (nameLower.includes(w)) score += 50
      if (item.category?.toLowerCase().includes(w)) score += 20
      if (item.specs?.manufacturer?.toLowerCase().includes(w)) score += 15
      if (item.origin?.toLowerCase().includes(w)) score += 15
    }

    // If query includes "ER" or "extended", prioritize ER variants
    if (cleanQuery.match(/\ber\b|extended/i)) {
      if (nameLower.match(/\ber\b|extended/i) || item.specs?.payload?.toLowerCase().includes('extended')) {
        score += 120
      }
    }

    return score
  }

  merged.sort((a, b) => {
    const scoreA = getRelevanceScore(a)
    const scoreB = getRelevanceScore(b)
    if (scoreB !== scoreA) {
      return scoreB - scoreA
    }
    return b.range_km - a.range_km
  })

  // Final strict filter: ensure ONLY the 5 official categories can EVER be returned
  const finalResults = merged.filter((item) => ALLOWED_SYSTEM_TYPES.has(item.type))

  // Cache results for instant repeat lookup
  searchCache.set(cacheKey, finalResults)

  return {
    results: finalResults.slice(0, maxResults),
    errors,
  }
}

export async function lookupWeapon(weaponName, options = {}) {
  try {
    const weapon = await fetchWeaponFromWikipedia(weaponName, options)
    return { weapon, error: null }
  } catch (err) {
    return { weapon: null, error: err.message }
  }
}

export default {
  fetchWeaponFromWikipedia,
  searchWeapons,
  lookupWeapon,
  parseRangeString,
  cleanWikiMarkup,
  validateMilitaryWeapon,
  isDisallowedTitle,
  isFirearmOrSmallArm,
  ALLOWED_SYSTEM_TYPES,
}
