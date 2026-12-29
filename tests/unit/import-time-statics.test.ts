import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Metadata, DecoratorCategories } from "@decaf-ts/decoration";
import {
  list,
  Model,
  model,
  ModelArg,
  ModelBuilder,
  PACKAGE_NAME,
  required,
  type,
  Validation,
  ValidationKeys,
  VERSION,
} from "../../src";

const PACKAGE_ROOT = resolve(__dirname, "../..");
const PACKAGE_VERSION = JSON.parse(
  readFileSync(resolve(PACKAGE_ROOT, "package.json"), "utf8")
).version as string;

const RESTORED_STATICS = {
  validationFor: { name: "bound ", length: 3 },
  validatableProperties: { name: "bound ", length: 1 },
  modelName: { name: "bound ", length: 1 },
  allowedTypes: { name: "bound ", length: 2 },
  getPropDesignTypes: { name: "bound ", length: 2 },
  isModel: { name: "bound isModel", length: 1 },
  isPropertyModel: { name: "bound isPropertyModel", length: 2 },
  getAttributes: { name: "bound getAttributes", length: 1 },
} as const;

const REMOVED_EXPORTS = [
  "installDecoratorValidation",
  "uninstallDecoratorValidation",
  "DECORATOR_VALIDATION_EXTENSION",
  "validationFor",
  "validatableProperties",
  "modelName",
  "allowedTypes",
  "getPropDesignTypes",
  "isModel",
  "isPropertyModel",
  "getAttributes",
] as const;

type ModuleKind = "esm" | "cjs";

function probeScript(moduleKind: ModuleKind, body: string): string {
  const importMetadata =
    moduleKind === "esm"
      ? 'import { Metadata } from "@decaf-ts/decoration";'
      : 'const { Metadata } = require("@decaf-ts/decoration");';
  const importEntry =
    moduleKind === "esm"
      ? `import * as mod from ${JSON.stringify(
          pathToFileURL(resolve(PACKAGE_ROOT, "lib/esm/index.js")).href
        )};`
      : `const mod = require(${JSON.stringify(
          resolve(PACKAGE_ROOT, "lib/cjs/index.cjs")
        )});`;
  return [importMetadata, importEntry, body].join("\n");
}

function runFreshProcess(moduleKind: ModuleKind, body: string): any {
  const args =
    moduleKind === "esm"
      ? ["--input-type=module", "-e", probeScript(moduleKind, body)]
      : ["-e", probeScript(moduleKind, body)];
  const output = execFileSync(process.execPath, args, {
    cwd: PACKAGE_ROOT,
    encoding: "utf8",
  });
  return JSON.parse(output.trim());
}

function freshImportProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
const statics = Object.fromEntries(${JSON.stringify(
      Object.keys(RESTORED_STATICS)
    )}.map((name) => [name, {
  type: typeof Metadata[name],
  name: typeof Metadata[name] === "function" ? Metadata[name].name : null,
  length: typeof Metadata[name] === "function" ? Metadata[name].length : null,
}]));

class ProbeChild extends mod.Model { constructor(arg) { super(arg); } }
mod.required()(ProbeChild.prototype, "label");
const Child = mod.model()(ProbeChild);

class ProbeParent extends mod.Model { constructor(arg) { super(arg); } }
mod.required()(ProbeParent.prototype, "title");
mod.type(Child)(ProbeParent.prototype, "child");
mod.list(String)(ProbeParent.prototype, "tags");
const Parent = mod.model()(ProbeParent);
const instance = new Parent({ title: "t", child: new Child({ label: "x" }), tags: ["a"] });

const detachedValidationFor = Metadata.validationFor;
console.log(JSON.stringify({
  library: Metadata.libraries()[mod.PACKAGE_NAME] ?? null,
  version: mod.VERSION,
  packageName: mod.PACKAGE_NAME,
  statics,
  modelStatics: {
    getAttributes: typeof mod.Model.getAttributes,
    isModel: typeof mod.Model.isModel,
    isPropertyModel: typeof mod.Model.isPropertyModel,
  },
  exports: Object.fromEntries(${JSON.stringify(REMOVED_EXPORTS)}.map((name) => [name, typeof mod[name]])),
  rootExportCount: Object.keys(mod).length,
  behavior: {
    modelName: Metadata.modelName(Parent),
    attributes: Metadata.getAttributes(Parent).slice().sort(),
    validatable: Metadata.validatableProperties(Parent).slice().sort(),
    validatableIgnoringTitle: Metadata.validatableProperties(Parent, "title").slice().sort(),
    required: !!Metadata.validationFor(Parent, "title", "required"),
    detachedRequired: !!detachedValidationFor(Parent, "title", "required"),
    isModel: Metadata.isModel(instance),
    isNotModel: Metadata.isModel({}),
    isPropertyModelChild: Metadata.isPropertyModel(instance, "child"),
    isPropertyModelTitle: Metadata.isPropertyModel(instance, "title") ?? null,
    modelGetAttributes: mod.Model.getAttributes(Parent).slice().sort(),
    modelIsModel: mod.Model.isModel(instance),
  },
}));
`
  );
}

@model()
class ImportTimeChild extends Model {
  @required()
  label?: string;

  constructor(arg?: ModelArg<ImportTimeChild>) {
    super(arg);
    Model.fromObject(this, arg);
  }
}

@model()
class ImportTimeParent extends Model {
  @required()
  title?: string;

  @type([String, Number])
  code?: string | number;

  @type(ImportTimeChild)
  child?: ImportTimeChild;

  @list(ImportTimeChild)
  children?: ImportTimeChild[];

  constructor(arg?: ModelArg<ImportTimeParent>) {
    super(arg);
    Model.fromObject(this, arg);
  }
}

describe("decorator-validation import-time statics", () => {
  it("installs every restored Metadata static with its original name, arity and binding", () => {
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
    for (const [name, expected] of Object.entries(RESTORED_STATICS)) {
      const staticFn = (Metadata as any)[name];
      expect(typeof staticFn).toBe("function");
      expect(staticFn.name).toBe(expected.name);
      expect(staticFn.length).toBe(expected.length);
    }
  });

  it("restores Metadata static behavior and Model delegation", () => {
    const instance = new ImportTimeParent({
      title: "title",
      code: 1,
      child: new ImportTimeChild({ label: "child" }),
      children: [new ImportTimeChild({ label: "list" })],
    });

    expect(Metadata.modelName(ImportTimeParent)).toBe("ImportTimeParent");

    const attributes = Metadata.getAttributes(ImportTimeParent);
    expect(attributes).toHaveLength(4);
    expect(attributes).toEqual(
      expect.arrayContaining(["title", "code", "child", "children"])
    );
    expect(Model.getAttributes(ImportTimeParent)).toEqual(attributes);
    expect(Metadata.getAttributes(instance)).toEqual(attributes);

    expect(Metadata.validatableProperties(ImportTimeParent)).toEqual(
      expect.arrayContaining(["title", "code", "child", "children"])
    );
    expect(Metadata.validatableProperties(ImportTimeParent, "title")).toEqual(
      expect.arrayContaining(["code", "child", "children"])
    );
    expect(
      Metadata.validatableProperties(ImportTimeParent, "title")
    ).not.toContain("title");

    const validations = Metadata.validationFor(ImportTimeParent);
    expect(validations).toBeDefined();
    expect(Object.keys(validations || {})).toEqual(
      expect.arrayContaining(["title", "code", "child", "children"])
    );
    expect(
      Metadata.validationFor(
        ImportTimeParent,
        "title",
        ValidationKeys.REQUIRED
      )
    ).toBeDefined();
    expect(
      (Metadata as any).validationFor(
        ImportTimeParent,
        "title",
        ValidationKeys.REQUIRED
      )
    ).toBeDefined();

    expect(Metadata.allowedTypes(ImportTimeParent, "code")).toEqual([
      String,
      Number,
    ]);
    const design = Metadata.getPropDesignTypes(ImportTimeParent, "child");
    expect(design.designTypes).toContain(ImportTimeChild);
    expect(design.designType).toBe(ImportTimeChild);

    expect(Metadata.isModel(instance)).toBe(true);
    expect(Metadata.isModel({})).toBe(false);
    expect(Model.isModel(instance)).toBe(true);
    expect(Metadata.isPropertyModel(instance, "child")).toBe(true);
    expect(Metadata.isPropertyModel(instance, "title")).toBeUndefined();
    expect(Model.isPropertyModel(instance, "child")).toBe(true);
    expect(Model.isPropertyModel(instance, "title")).toBeUndefined();

    const detachedGetAttributes = (Metadata as any).getAttributes;
    expect(detachedGetAttributes(ImportTimeParent)).toEqual(attributes);
  });

  it("wires Validation.registerDecorator and decoratorFromKey through Metadata DECORATORS", () => {
    const key = "importTimeStaticsCustom";
    const factory = (message = "custom") =>
      function customDecorator(): void {
        void message;
      };

    Validation.registerDecorator(key, factory);
    expect(Validation.decoratorFromKey(key)).toBe(factory);
    expect(
      Metadata.decorators(
        DecoratorCategories.DECORATORS,
        Metadata.key(ValidationKeys.REFLECT, key)
      )
    ).toBe(factory);
  });

  it("loads ModelBuilder and BaseAttributeBuilder helpers from Metadata categories", () => {
    const modelHelperName = "importTimeModelBuilderHelper";
    const attributeHelperName = "importTimeAttributeBuilderHelper";
    Metadata.registerDecorator(
      DecoratorCategories.MODEL_BUILDER,
      modelHelperName,
      function importTimeModelBuilderHelper(this: any) {
        return this;
      }
    );
    Metadata.registerDecorator(
      DecoratorCategories.ATTRIBUTE_BUILDER,
      attributeHelperName,
      function importTimeAttributeBuilderHelper(this: any) {
        return this;
      }
    );

    const builder = new ModelBuilder();
    expect(typeof (builder as any)[modelHelperName]).toBe("function");
    const attribute = (builder as any).string("name");
    expect(typeof attribute[attributeHelperName]).toBe("function");
  });

  for (const moduleKind of ["esm", "cjs"] as const) {
    it(`registers library, statics and restored behavior on a fresh ${moduleKind} import`, () => {
      const result = freshImportProbe(moduleKind);

      expect(result.packageName).toBe("@decaf-ts/decorator-validation");
      expect(result.version).toBe(PACKAGE_VERSION);
      expect(result.library).toBe(result.version);
      expect(result.statics).toEqual(
        Object.fromEntries(
          Object.entries(RESTORED_STATICS).map(([name, expected]) => [
            name,
            { type: "function", ...expected },
          ])
        )
      );
      expect(result.modelStatics).toEqual({
        getAttributes: "function",
        isModel: "function",
        isPropertyModel: "function",
      });
      for (const name of REMOVED_EXPORTS) {
        expect(result.exports[name]).toBe("undefined");
      }
      expect(result.rootExportCount).toBe(131);
      expect(result.behavior).toEqual({
        modelName: "ProbeParent",
        attributes: ["child", "tags", "title"],
        validatable: ["child", "tags", "title"],
        validatableIgnoringTitle: ["child", "tags"],
        required: true,
        detachedRequired: true,
        isModel: true,
        isNotModel: false,
        isPropertyModelChild: true,
        isPropertyModelTitle: null,
        modelGetAttributes: ["child", "tags", "title"],
        modelIsModel: true,
      });
    });
  }
});
