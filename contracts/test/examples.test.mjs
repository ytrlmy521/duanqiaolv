import { beforeAll, describe, expect, it } from "vitest";
import SwaggerParser from "@apidevtools/swagger-parser";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { fileURLToPath } from "node:url";

let api;

const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);

beforeAll(async () => {
  api = await SwaggerParser.dereference(fileURLToPath(new URL("../openapi.yaml", import.meta.url)));
});

function collectExamples(spec) {
  const cases = [];

  for (const [path, operations] of Object.entries(spec.paths || {})) {
    for (const [method, operation] of Object.entries(operations || {})) {
      if (!operation?.responses) continue;

      for (const [statusCode, response] of Object.entries(operation.responses)) {
        const json = response?.content?.["application/json"];
        if (!json?.schema) continue;

        if (json.example !== undefined) {
          cases.push({
            id: `${method.toUpperCase()} ${path} ${statusCode} example`,
            schema: json.schema,
            example: json.example,
          });
        }

        for (const [exampleName, exampleDef] of Object.entries(json.examples || {})) {
          cases.push({
            id: `${method.toUpperCase()} ${path} ${statusCode} examples.${exampleName}`,
            schema: json.schema,
            example: exampleDef?.value,
          });
        }
      }
    }
  }

  return cases;
}

describe("openapi examples conform to schemas", () => {
  it("collects at least one example", () => {
    expect(collectExamples(api).length).toBeGreaterThan(0);
  });

  it("every response example validates against its schema", () => {
    const failures = [];

    for (const testCase of collectExamples(api)) {
      const validate = ajv.compile(testCase.schema);
      if (!validate(testCase.example)) {
        failures.push(`${testCase.id}: ${ajv.errorsText(validate.errors)}`);
      }
    }

    expect(failures, failures.join("\n")).toEqual([]);
  });
});
