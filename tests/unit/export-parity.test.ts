import * as root from "../../src";
import * as modelBuilder from "../../src/model/Builder";
import * as modelValidation from "../../src/model/validation";
import * as validationDecorators from "../../src/validation/decorators";

describe("split module export parity", () => {
  it("preserves the public root runtime export surface", () => {
    const rootExports = Object.keys(root);

    expect(rootExports).toHaveLength(131);
    expect(rootExports).toEqual(
      expect.arrayContaining([
        "required",
        "min",
        "max",
        "minlength",
        "maxlength",
        "step",
        "pattern",
        "email",
        "url",
        "password",
        "date",
        "eq",
        "diff",
        "lt",
        "lte",
        "gt",
        "gte",
        "list",
        "type",
        "option",
        "ModelBuilder",
        "AttributeBuilder",
        "validate",
        "validateDecorator",
        "validateDecorators",
        "getValidationPlan",
      ])
    );
  });

  it("keeps every split barrel re-exported from the root", () => {
    const rootExports = new Set(Object.keys(root));

    for (const barrel of [
      validationDecorators,
      modelBuilder,
      modelValidation,
    ]) {
      const keys = Object.keys(barrel);
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) {
        expect(rootExports.has(key)).toBe(true);
      }
    }
  });
});
