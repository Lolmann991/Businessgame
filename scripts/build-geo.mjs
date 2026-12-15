/**
 * Bereitet die Geodaten für das Spiel auf und schreibt sie nach public/geo/.
 *
 *   npm run geo
 *
 * Quellen:
 * - Natural Earth (Public Domain), über das offizielle GitHub-Repo nvkelso/natural-earth-vector
 * - GeoNames (CC BY 4.0), über das npm-Paket all-the-cities (cities1000)
 *
 * Die Rohdaten werden in scripts/.cache/ zwischengespeichert (nicht im Repo).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import mapshaper from 'mapshaper'

const require = createRequire(import.meta.url)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = join(root, 'scripts', '.cache')
const outDir = join(root, 'public', 'geo')
mkdirSync(cacheDir, { recursive: true })
mkdirSync(outDir, { recursive: true })

const NE_BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
/** Mindest-Einwohnerzahl für spielbare Städte. */
const MIN_CITY_POPULATION = 10_000

function download(file) {
  const target = join(cacheDir, file)
  if (!existsSync(target)) {
    console.log(`Lade ${file} …`)
    execFileSync('curl', ['-sSfL', '-o', target, NE_BASE + file], { stdio: 'inherit' })
  }
  return readFileSync(target, 'utf8')
}

async function toTopo(geojson, commands, layerName) {
  const out = await mapshaper.applyCommands(
    `-i in.json name=${layerName} ${commands} -o out.json format=topojson quantization=100000`,
    { 'in.json': geojson },
  )
  return out['out.json'].toString()
}

function write(name, content) {
  const file = join(outDir, name)
  writeFileSync(file, content)
  console.log(`✓ public/geo/${name} (${(statSync(file).size / 1024).toFixed(0)} KB)`)
}

// 1) Länder der Welt
const world = await toTopo(
  download('ne_50m_admin_0_countries.geojson'),
  [
    `-each 'id=ADM0_A3, name=NAME_DE || NAME, continent=CONTINENT, iso2=ISO_A2_EH, population=POP_EST'`,
    `-filter-fields id,name,continent,iso2,population`,
    `-simplify 25% keep-shapes`,
  ].join(' '),
  'countries',
)
write('world.json', world)

// 2) Bundesländer Deutschland
const admin1 = JSON.parse(download('ne_10m_admin_1_states_provinces.geojson'))
const deStates = {
  type: 'FeatureCollection',
  features: admin1.features.filter((f) => f.properties.iso_a2 === 'DE'),
}
const gnToIso = Object.fromEntries(
  deStates.features.map((f) => [f.properties.gn_a1_code, f.properties.iso_3166_2]),
)
write(
  'de-states.json',
  await toTopo(
    JSON.stringify(deStates),
    [
      `-each 'id=iso_3166_2, name=name_de || name'`,
      `-filter-fields id,name`,
      `-simplify 20% keep-shapes`,
    ].join(' '),
    'states',
  ),
)

// 3) Städte Deutschland ab MIN_CITY_POPULATION (GeoNames)
const cities = require('all-the-cities')
  .filter((c) => c.country === 'DE' && c.population >= MIN_CITY_POPULATION && c.featureCode !== 'PPLX')
  .map((c) => ({
    id: c.cityId,
    name: c.name.replace(/^(Gemeinde|Stadt|Flecken) /, ''),
    state: gnToIso[`DE.${c.adminCode}`] ?? null,
    lat: Math.round(c.loc.coordinates[1] * 10000) / 10000,
    lon: Math.round(c.loc.coordinates[0] * 10000) / 10000,
    population: c.population,
  }))
  .filter((c) => c.state)
  .sort((a, b) => b.population - a.population)
write('cities-de.json', JSON.stringify(cities))

const perState = Object.groupBy(cities, (c) => c.state)
console.log(
  'Städte je Bundesland:',
  Object.entries(perState)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(' '),
)
