#!/usr/bin/env node

const Ajv = require("ajv");
const addFormats = require("ajv-formats");
const fs = require("fs");
const path = require("path");

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

// Discover taxonomy files dynamically
function discoverTaxonomyFiles() {
  const files = fs.readdirSync(__dirname);
  return files
    .filter((f) => f.match(/^software-taxonomy-.+\.json$/))
    .map((f) => ({
      schema: "schemas/software-taxonomy.schema.json",
      data: f,
    }));
}

// Define schema-to-data mappings
const validations = [
  {
    schema: "schemas/software-products.schema.json",
    data: "software-products.json",
  },
  {
    schema: "schemas/software-vendors.schema.json",
    data: "software-vendors.json",
  },
  {
    schema: "schemas/software-assessments.schema.json",
    data: "software-assessments.json",
  },
  // Dynamically discovered taxonomy files
  ...discoverTaxonomyFiles(),
  {
    schema: "schemas/software-taxonomy.schema.json",
    data: "software-personas.json",
  },
  {
    schema: "schemas/software-taxonomy.schema.json",
    data: "software-tags.json",
  },
  {
    schema: "schemas/software-alternatives.schema.json",
    data: "software-alternatives.json",
  },
  {
    schema: "schemas/software-sources.schema.json",
    data: "software-sources.json",
  },
  {
    schema: "schemas/canonical-categories.schema.json",
    data: "canonical-categories.json",
  },
  {
    schema: "schemas/publiccode-mappings.schema.json",
    data: "publiccode-mappings.json",
  },
];

const baseDir = __dirname;

function loadJson(filePath) {
  const fullPath = path.join(baseDir, filePath);
  if (!fs.existsSync(fullPath)) {
    return { error: `File not found: ${filePath}` };
  }
  try {
    const content = fs.readFileSync(fullPath, "utf8");
    return { data: JSON.parse(content) };
  } catch (e) {
    return { error: `JSON parse error in ${filePath}: ${e.message}` };
  }
}

function formatErrors(errors) {
  return errors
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

console.log("Validating data files against schemas...\n");

let hasErrors = false;
const results = [];

for (const { schema, data } of validations) {
  const schemaResult = loadJson(schema);
  const dataResult = loadJson(data);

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
    console.log(`✗ ${result.file}`);
    console.log(result.errors);
  }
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
