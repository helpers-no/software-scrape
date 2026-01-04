#!/usr/bin/env node

const Ajv = require("ajv");
const addFormats = require("ajv-formats");
const fs = require("fs");
const path = require("path");

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

// Schema directory is in schemas/ relative to this file (data/software/)
const schemaDir = path.join(__dirname, "schemas");
const dataDir = __dirname;

// Define schema-to-data mappings
const validations = [
  {
    schema: "products-enriched.schema.json",
    data: "products.json",
  },
  {
    schema: "products-lite.schema.json",
    data: "products-lite.json",
  },
  {
    schema: "taxonomies.schema.json",
    data: "taxonomies.json",
  },
];

function loadJson(filePath) {
  if (!fs.existsSync(filePath)) {
    return { error: `File not found: ${filePath}` };
  }
  try {
    const content = fs.readFileSync(filePath, "utf8");
    return { data: JSON.parse(content) };
  } catch (e) {
    return { error: `JSON parse error in ${filePath}: ${e.message}` };
  }
}

function formatErrors(errors) {
  return errors
    .slice(0, 10) // Limit to first 10 errors
    .map((err) => {
      const path = err.instancePath || "(root)";
      const message = err.message;
      const additionalInfo = err.params
        ? ` (${JSON.stringify(err.params)})`
        : "";
      return `    ${path}: ${message}${additionalInfo}`;
    })
    .join("\n");
}

console.log("Validating data/software files against schemas...\n");

let hasErrors = false;
const results = [];

for (const { schema, data } of validations) {
  const schemaPath = path.join(schemaDir, schema);
  const dataPath = path.join(dataDir, data);

  const schemaResult = loadJson(schemaPath);
  const dataResult = loadJson(dataPath);

  if (schemaResult.error) {
    results.push({ file: data, status: "ERROR", message: schemaResult.error });
    hasErrors = true;
    continue;
  }

  if (dataResult.error) {
    results.push({ file: data, status: "ERROR", message: dataResult.error });
    hasErrors = true;
    continue;
  }

  const validate = ajv.compile(schemaResult.data);
  const valid = validate(dataResult.data);

  if (valid) {
    results.push({ file: data, status: "PASS" });
  } else {
    results.push({
      file: data,
      status: "FAIL",
      errors: formatErrors(validate.errors),
      errorCount: validate.errors.length,
    });
    hasErrors = true;
  }
}

// Print results
for (const result of results) {
  if (result.status === "PASS") {
    console.log(`✓ ${result.file}`);
  } else if (result.status === "ERROR") {
    console.log(`✗ ${result.file}`);
    console.log(`    ${result.message}`);
  } else {
    console.log(`✗ ${result.file} (${result.errorCount} errors)`);
    console.log(result.errors);
    if (result.errorCount > 10) {
      console.log(`    ... and ${result.errorCount - 10} more errors`);
    }
  }
}

// Stub enrichment validation
const stubsPath = path.join(__dirname, "../../scraped/normalized/stub-products.json");
const wikidataPath = path.join(__dirname, "../../scraped/normalized/wikidata-enrichment.json");

if (fs.existsSync(stubsPath) && fs.existsSync(wikidataPath)) {
  const stubsResult = loadJson(stubsPath);
  const wikidataResult = loadJson(wikidataPath);

  if (!stubsResult.error && !wikidataResult.error) {
    const stubIds = new Set(stubsResult.data.itemListElement.map(s => s.identifier));
    const enrichments = wikidataResult.data.itemListElement || [];
    const enrichedIds = new Set(enrichments.map(e => e.identifier));

    // Count found vs not-found
    const foundCount = enrichments.filter(e => !e._notFound).length;
    const notFoundCount = enrichments.filter(e => e._notFound).length;

    // Stubs that haven't been attempted yet
    const unattempted = [...stubIds].filter(id => !enrichedIds.has(id));

    if (unattempted.length === 0) {
      results.push({ file: "stub-enrichment", status: "PASS" });
      console.log(`✓ stub-enrichment (${stubIds.size} stubs: ${foundCount} found, ${notFoundCount} not in Wikidata)`);
    } else {
      results.push({
        file: "stub-enrichment",
        status: "FAIL",
        errors: `    ${unattempted.length} of ${stubIds.size} stubs not attempted:\n    - ${unattempted.slice(0, 10).join("\n    - ")}${unattempted.length > 10 ? `\n    ... and ${unattempted.length - 10} more` : ""}`,
        errorCount: unattempted.length,
      });
      hasErrors = true;
      console.log(`✗ stub-enrichment (${unattempted.length}/${stubIds.size} stubs NOT attempted)`);
      console.log(`    Run: npm run scrape:wikidata`);
    }
  }
} else {
  console.log(`⚠ stub-enrichment (skipped - files not found)`);
}

// Summary
console.log("\n" + "─".repeat(50));
const passed = results.filter((r) => r.status === "PASS").length;
const failed = results.filter((r) => r.status !== "PASS").length;
console.log(`Results: ${passed} passed, ${failed} failed`);

if (hasErrors) {
  process.exit(1);
} else {
  console.log("\nAll validations passed!");
  process.exit(0);
}
