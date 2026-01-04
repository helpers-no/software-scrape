/**
 * Wikidata SPARQL Query Templates
 *
 * Key properties used:
 * - P31: instance of (software, company, etc.)
 * - P279: subclass of
 * - P856: official website
 * - P17: country
 * - P275: license
 * - P178: developer (manufacturer)
 * - P154: logo image
 * - P18: image
 *
 * Software types:
 * - Q7397: software
 * - Q341: free software
 * - Q1130645: open-source software
 * - Q166142: application software
 *
 * Company types:
 * - Q4830453: enterprise/business
 * - Q783794: company
 * - Q6881511: enterprise
 */

/**
 * Search for software by exact name match
 * Returns: item, label, description, website, country, license, developer
 */
export function querySoftwareByName(name: string): string {
  // Escape special characters for SPARQL
  const escapedName = name.replace(/"/g, '\\"').replace(/\\/g, '\\\\');

  // Minimal query - just find if item exists (fast)
  return `
SELECT ?item ?itemLabel ?itemDescription WHERE {
  ?item rdfs:label "${escapedName}"@en.
  VALUES ?type { wd:Q7397 wd:Q341 wd:Q1130645 wd:Q166142 wd:Q21127166 wd:Q619293 }
  ?item wdt:P31 ?type.
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 5
`;
}

/**
 * Get full details for a software item by Wikidata ID
 * Includes label and description for enrichment
 */
export function querySoftwareDetails(wikidataId: string): string {
  return `
SELECT ?itemLabel ?itemDescription ?website ?countryLabel ?licenseLabel ?developerLabel ?developerId WHERE {
  wd:${wikidataId} rdfs:label ?itemLabel. FILTER(LANG(?itemLabel) = "en")
  OPTIONAL { wd:${wikidataId} schema:description ?itemDescription. FILTER(LANG(?itemDescription) = "en") }
  OPTIONAL { wd:${wikidataId} wdt:P856 ?website. }
  OPTIONAL { wd:${wikidataId} wdt:P495 ?country. }
  OPTIONAL { wd:${wikidataId} wdt:P275 ?license. }
  OPTIONAL {
    wd:${wikidataId} wdt:P178 ?developer.
    BIND(REPLACE(STR(?developer), "http://www.wikidata.org/entity/", "") AS ?developerId)
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 1
`;
}

/**
 * Verify if a Wikidata item is a software/application type
 * Returns the item if it matches software types, empty if not
 */
export function querySoftwareTypeCheck(wikidataId: string): string {
  return `
ASK {
  VALUES ?type {
    wd:Q7397       # software
    wd:Q341        # free software
    wd:Q1130645    # open-source software
    wd:Q166142     # application software
    wd:Q21127166   # web application
    wd:Q619293     # SaaS
    wd:Q1254596    # cloud computing
    wd:Q241317     # computing platform
    wd:Q218616     # web service
    wd:Q131569     # database management system
    wd:Q9135       # operating system
    wd:Q2429814    # video game
    wd:Q7889       # video game
    wd:Q28057047   # productivity software
    wd:Q185534     # social media
    wd:Q193424     # web service
  }
  wd:${wikidataId} wdt:P31 ?actualType.
  ?actualType wdt:P279* ?type.
}
`;
}

/**
 * Search for software by fuzzy name match (contains)
 * Simplified to avoid slow subclass traversal and OPTIONAL clauses
 */
export function querySoftwareByNameFuzzy(name: string): string {
  const escapedName = name.replace(/"/g, '\\"').replace(/\\/g, '\\\\').toLowerCase();

  return `
SELECT ?item ?itemLabel ?itemDescription WHERE {
  ?item rdfs:label ?label.
  FILTER(LANG(?label) = "en")
  FILTER(CONTAINS(LCASE(?label), "${escapedName}"))
  VALUES ?type { wd:Q7397 wd:Q341 wd:Q1130645 wd:Q166142 wd:Q21127166 wd:Q619293 }
  ?item wdt:P31 ?type.
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 10
`;
}

/**
 * Get company/organization details by Wikidata ID
 */
export function queryCompanyById(wikidataId: string): string {
  return `
SELECT ?itemLabel ?itemDescription ?website ?countryLabel ?headquarters WHERE {
  wd:${wikidataId} rdfs:label ?itemLabel.
  FILTER(LANG(?itemLabel) = "en")

  # Optional: description
  OPTIONAL { wd:${wikidataId} schema:description ?itemDescription. FILTER(LANG(?itemDescription) = "en") }

  # Optional: official website
  OPTIONAL { wd:${wikidataId} wdt:P856 ?website. }

  # Optional: country
  OPTIONAL { wd:${wikidataId} wdt:P17 ?country. }

  # Optional: headquarters location
  OPTIONAL {
    wd:${wikidataId} wdt:P159 ?hq.
    ?hq wdt:P17 ?hqCountry.
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],en". }
}
LIMIT 1
`;
}

/**
 * Search for company/business by name
 */
export function queryCompanyByName(name: string): string {
  const escapedName = name.replace(/"/g, '\\"').replace(/\\/g, '\\\\');

  return `
SELECT DISTINCT ?item ?itemLabel ?itemDescription ?website ?countryLabel WHERE {
  # Find business/company with matching label
  ?item rdfs:label "${escapedName}"@en.

  # Must be an instance of business/company or subclass
  {?item wdt:P31/wdt:P279* wd:Q4830453.} UNION
  {?item wdt:P31/wdt:P279* wd:Q783794.} UNION
  {?item wdt:P31/wdt:P279* wd:Q6881511.}

  # Optional: official website
  OPTIONAL { ?item wdt:P856 ?website. }

  # Optional: country
  OPTIONAL { ?item wdt:P17 ?country. }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],en". }
}
LIMIT 5
`;
}

/**
 * Batch query for multiple software names
 * More efficient than individual queries
 */
export function querySoftwareBatch(names: string[]): string {
  const values = names.map(n => `"${n.replace(/"/g, '\\"')}"@en`).join(' ');

  return `
SELECT DISTINCT ?item ?itemLabel ?searchName ?itemDescription ?website ?countryLabel ?licenseLabel ?developerLabel ?developerId WHERE {
  VALUES ?searchName { ${values} }

  ?item rdfs:label ?searchName.

  # Must be an instance of software or subclass
  ?item wdt:P31/wdt:P279* wd:Q7397.

  # Optional: official website
  OPTIONAL { ?item wdt:P856 ?website. }

  # Optional: country of origin
  OPTIONAL { ?item wdt:P495 ?country. }

  # Optional: license
  OPTIONAL { ?item wdt:P275 ?license. }

  # Optional: developer/manufacturer
  OPTIONAL {
    ?item wdt:P178 ?developer.
    BIND(REPLACE(STR(?developer), "http://www.wikidata.org/entity/", "") AS ?developerId)
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],en". }
}
`;
}
