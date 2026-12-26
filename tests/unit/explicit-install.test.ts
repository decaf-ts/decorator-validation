import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { it } from "@decaf-ts/for-testing";
import { Metadata } from "@decaf-ts/decoration";
import {
  DECORATOR_VALIDATION_EXTENSION,
  Model,
  allowedTypes,
  getAttributes,
  getPropDesignTypes,
  installDecoratorValidation,
  isModel,
  isPropertyModel,
  list,
  model,
  modelBaseDecorator,
  modelName,
  PACKAGE_NAME,
  required,
  type,
  uninstallDecoratorValidation,
  VERSION,
  validatableProperties,
  validationFor,
  ValidationKeys,
} from "../../src";
import type { ModelArg } from "../../src";

const METADATA_STATICS = [
  "validationFor",
  "validatableProperties",
  "modelName",
  "allowedTypes",
  "getPropDesignTypes",
  "isModel",
  "isPropertyModel",
  "getAttributes",
] as const;

const PACKAGE_ROOT = resolve(__dirname, "../..");

const FREE_FUNCTIONS: Record<
  (typeof METADATA_STATICS)[number],
  (typeof validationFor) | unknown
> = {
  validationFor,
  validatableProperties,
  modelName,
  allowedTypes,
  getPropDesignTypes,
  isModel,
  isPropertyModel,
  getAttributes,
};

type ModuleKind = "esm" | "cjs";

function moduleScript(moduleKind: ModuleKind): string {
  if (moduleKind === "esm") {
    const entry = pathToFileURL(
      resolve(PACKAGE_ROOT, "lib/esm/index.js")
    ).href;
    return [
      'import { Metadata } from "@decaf-ts/decoration";',
      `import * as mod from ${JSON.stringify(entry)};`,
    ].join("\n");
  }
  const entry = resolve(PACKAGE_ROOT, "lib/cjs/index.cjs");
  return [
    'const { Metadata } = require("@decaf-ts/decoration");',
    `const mod = require(${JSON.stringify(entry)});`,
  ].join("\n");
}

function runFreshProcess(moduleKind: ModuleKind, body: string): any {
  const script = [moduleScript(moduleKind), body].join("\n");
  const args =
    moduleKind === "esm" ? ["--input-type=module", "-e", script] : ["-e", script];
  const output = execFileSync(process.execPath, args, {
    cwd: PACKAGE_ROOT,
    encoding: "utf8",
  });
  return JSON.parse(output.trim());
}

const STATICS_ARRAY_SOURCE = JSON.stringify(METADATA_STATICS);

function staticTypesExpression(property: string): string {
  return `const ${property} = Object.fromEntries(${STATICS_ARRAY_SOURCE}.map((name) => [name, typeof Metadata[name]]));`;
}

function freshImportProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${staticTypesExpression("statics")}
const exports = {
  installDecoratorValidation: typeof mod.installDecoratorValidation,
  uninstallDecoratorValidation: typeof mod.uninstallDecoratorValidation,
  DECORATOR_VALIDATION_EXTENSION: mod.DECORATOR_VALIDATION_EXTENSION,
  freeFunctions: Object.fromEntries(${STATICS_ARRAY_SOURCE}.map((name) => [name, typeof mod[name]])),
  Model: typeof mod.Model,
  model: typeof mod.model,
  required: typeof mod.required,
};
console.log(JSON.stringify({
  statics,
  exports,
  registered: Metadata.libraries()[mod.PACKAGE_NAME] ?? null,
  packageName: mod.PACKAGE_NAME,
  version: mod.VERSION,
}));
`
  );
}

function freshLifecycleProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${staticTypesExpression("before")}
const versionOf = () => Metadata.libraries()[mod.PACKAGE_NAME] ?? null;
const beforeRegistered = versionOf();
const first = mod.installDecoratorValidation();
const second = mod.installDecoratorValidation();
const duringRegistered = versionOf();
${staticTypesExpression("during")}
const handle = {
  sameHandle: first === second,
  name: first.name,
  extension: mod.DECORATOR_VALIDATION_EXTENSION,
  keys: first.keys.map((entry) => entry.key).sort(),
};
mod.uninstallDecoratorValidation();
const afterRegistered = versionOf();
${staticTypesExpression("after")}
mod.uninstallDecoratorValidation();
const reinstalled = mod.installDecoratorValidation();
${staticTypesExpression("afterReinstall")}
const reinstallHandle = {
  sameAsFirst: reinstalled === first,
  name: reinstalled.name,
};
mod.uninstallDecoratorValidation();
${staticTypesExpression("final")}
console.log(JSON.stringify({
  before,
  beforeRegistered,
  during,
  duringRegistered,
  handle,
  after,
  afterRegistered,
  afterReinstall,
  reinstallHandle,
  final,
  finalRegistered: versionOf(),
  version: mod.VERSION,
}));
`
  );
}

function freshDecoratorTriggerProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
${staticTypesExpression("before")}
const TriggeredModel = mod.model()(class extends mod.Model {
  constructor(arg) {
    super(arg);
  }
});
${staticTypesExpression("afterModel")}
mod.uninstallDecoratorValidation();
${staticTypesExpression("between")}
class Plain {
}
mod.required()(Plain.prototype, "value");
${staticTypesExpression("afterRequired")}
console.log(JSON.stringify({ before, afterModel, between, afterRequired }));
`
  );
}

describe("decorator-validation explicit-install contract", () => {
  beforeEach(() => {
    uninstallDecoratorValidation();
  });

  afterAll(() => {
    uninstallDecoratorValidation();
  });

  it("importing the source entry leaves all 8 Metadata statics and the library registry unset", () => {
    expect(DECORATOR_VALIDATION_EXTENSION).toBe(
      "@decaf-ts/decorator-validation"
    );
    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }
    for (const name of METADATA_STATICS) {
      expect(typeof (FREE_FUNCTIONS as any)[name]).toBe("function");
    }
    expect(Metadata.libraries()[PACKAGE_NAME]).toBeUndefined();
  });

  it("installDecoratorValidation registers the library version idempotently and keeps it after uninstall", () => {
    expect(Metadata.libraries()[PACKAGE_NAME]).toBeUndefined();

    const first = installDecoratorValidation();
    const second = installDecoratorValidation();
    expect(second).toBe(first);
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);

    uninstallDecoratorValidation();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);

    installDecoratorValidation();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
    uninstallDecoratorValidation();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
  });

  for (const moduleKind of ["esm", "cjs"] as const) {
    it(`built ${moduleKind} entry import-only does not install statics and exposes the public surface`, () => {
      const result = freshImportProbe(moduleKind);
      expect(result.statics).toEqual(
        Object.fromEntries(METADATA_STATICS.map((name) => [name, "undefined"]))
      );
      expect(result.registered).toBeNull();
      expect(result.packageName).toBe("@decaf-ts/decorator-validation");
      expect(result.version).toBeTruthy();
      expect(result.exports).toEqual({
        installDecoratorValidation: "function",
        uninstallDecoratorValidation: "function",
        DECORATOR_VALIDATION_EXTENSION: "@decaf-ts/decorator-validation",
        freeFunctions: Object.fromEntries(
          METADATA_STATICS.map((name) => [name, "function"])
        ),
        Model: "function",
        model: "function",
        required: "function",
      });
    });

    it(`built ${moduleKind} entry install/uninstall lifecycle is idempotent`, () => {
      const result = freshLifecycleProbe(moduleKind);
      const undefinedStatics = Object.fromEntries(
        METADATA_STATICS.map((name) => [name, "undefined"])
      );
      const functionStatics = Object.fromEntries(
        METADATA_STATICS.map((name) => [name, "function"])
      );
      expect(result.before).toEqual(undefinedStatics);
      expect(result.beforeRegistered).toBeNull();
      expect(result.during).toEqual(functionStatics);
      expect(result.duringRegistered).toBe(result.version);
      expect(result.handle).toEqual({
        sameHandle: true,
        name: "@decaf-ts/decorator-validation",
        extension: "@decaf-ts/decorator-validation",
        keys: [...METADATA_STATICS].sort(),
      });
      expect(result.after).toEqual(undefinedStatics);
      expect(result.afterRegistered).toBe(result.version);
      expect(result.afterReinstall).toEqual(functionStatics);
      expect(result.reinstallHandle).toEqual({
        sameAsFirst: false,
        name: "@decaf-ts/decorator-validation",
      });
      expect(result.final).toEqual(undefinedStatics);
      expect(result.finalRegistered).toBe(result.version);
    });

    it(`built ${moduleKind} entry installs statics from model() and validation decorator triggers`, () => {
      const result = freshDecoratorTriggerProbe(moduleKind);
      const undefinedStatics = Object.fromEntries(
        METADATA_STATICS.map((name) => [name, "undefined"])
      );
      const functionStatics = Object.fromEntries(
        METADATA_STATICS.map((name) => [name, "function"])
      );
      expect(result.before).toEqual(undefinedStatics);
      expect(result.afterModel).toEqual(functionStatics);
      expect(result.between).toEqual(undefinedStatics);
      expect(result.afterRequired).toEqual(functionStatics);
    });
  }

  it("installDecoratorValidation installs all 8 statics and returns the same installation handle", () => {
    const first = installDecoratorValidation();
    const second = installDecoratorValidation();

    expect(second).toBe(first);
    expect(first.name).toBe(DECORATOR_VALIDATION_EXTENSION);
    expect(first.keys.map((entry) => entry.key).sort()).toEqual(
      [...METADATA_STATICS].sort()
    );
    expect(first.keys).toHaveLength(METADATA_STATICS.length);

    expect(Metadata.validationFor).toBe(validationFor);
    expect(Metadata.validatableProperties).toBe(validatableProperties);
    expect(Metadata.modelName).toBe(modelName);
    expect(Metadata.allowedTypes).toBe(allowedTypes);
    expect(Metadata.getPropDesignTypes).toBe(getPropDesignTypes);
    expect(Metadata.isModel).toBe(isModel);
    expect(Metadata.isPropertyModel).toBe(isPropertyModel);
    expect(Metadata.getAttributes).toBe(getAttributes);
  });

  it("uninstallDecoratorValidation removes all 8 statics and supports repeated uninstall and reinstall", () => {
    const first = installDecoratorValidation();
    expect(Metadata.validationFor).toBe(validationFor);

    uninstallDecoratorValidation();
    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }

    expect(() => uninstallDecoratorValidation()).not.toThrow();

    const reinstalled = installDecoratorValidation();
    expect(reinstalled).not.toBe(first);
    expect(reinstalled.name).toBe(DECORATOR_VALIDATION_EXTENSION);
    expect(Metadata.validationFor).toBe(validationFor);
    expect(Metadata.validatableProperties).toBe(validatableProperties);
    expect(Metadata.modelName).toBe(modelName);
    expect(Metadata.allowedTypes).toBe(allowedTypes);
    expect(Metadata.getPropDesignTypes).toBe(getPropDesignTypes);
    expect(Metadata.isModel).toBe(isModel);
    expect(Metadata.isPropertyModel).toBe(isPropertyModel);
    expect(Metadata.getAttributes).toBe(getAttributes);

    uninstallDecoratorValidation();
    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }
  });

  it("@model() triggers idempotent installation", () => {
    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }

    const Triggered = model()(
      class TriggeredModel extends Model {
        constructor(arg?: ModelArg<Model>) {
          super(arg);
        }
      }
    );

    for (const name of METADATA_STATICS) {
      expect(typeof (Metadata as any)[name]).toBe("function");
    }
    expect(installDecoratorValidation()).toBe(installDecoratorValidation());
    expect(typeof Triggered).toBe("function");
    expect(new Triggered()).toBeInstanceOf(Model);
  });

  it("modelBaseDecorator triggers installation directly", () => {
    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }

    class BaseTriggerModel extends Model {
      constructor(arg?: ModelArg<Model>) {
        super(arg);
      }
    }

    const Decorated = modelBaseDecorator(BaseTriggerModel);
    for (const name of METADATA_STATICS) {
      expect(typeof (Metadata as any)[name]).toBe("function");
    }
    expect(installDecoratorValidation()).toBe(installDecoratorValidation());
    expect(new Decorated()).toBeInstanceOf(Model);
  });

  const validationDecoratorCases: Array<[string, () => any]> = [
    ["required", () => required()],
    ["type", () => type(String)],
    ["list", () => list(String)],
  ];

  for (const [decoratorName, createDecorator] of validationDecoratorCases) {
    it(`${decoratorName} decorator triggers idempotent installation`, () => {
      for (const name of METADATA_STATICS) {
        expect((Metadata as any)[name]).toBeUndefined();
      }

      class Plain {
        value?: string;
      }

      createDecorator()(Plain.prototype, "value");

      for (const name of METADATA_STATICS) {
        expect(typeof (Metadata as any)[name]).toBe("function");
      }
      expect(installDecoratorValidation()).toBe(installDecoratorValidation());
    });
  }

  it("free functions and core behavior work with Metadata statics uninstalled", () => {
    @model()
    class ChildFixture extends Model {
      @required()
      label!: string;

      constructor(arg?: ModelArg<ChildFixture>) {
        super(arg);
      }
    }

    @model()
    class ParentFixture extends Model {
      @required()
      name!: string;

      @type(String)
      code!: string;

      @type(ChildFixture)
      child?: ChildFixture;

      constructor(arg?: ModelArg<ParentFixture>) {
        super(arg);
      }
    }

    expect(typeof Metadata.validationFor).toBe("function");
    uninstallDecoratorValidation();
    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }

    const child = new ChildFixture({ label: "child-label" });
    const valid = new ParentFixture({
      name: "valid",
      code: "c1",
      child,
    });

    expect(valid).toBeInstanceOf(ParentFixture);
    expect(valid).toBeInstanceOf(Model);
    expect(child).toBeInstanceOf(ChildFixture);

    expect(modelName(ParentFixture)).toBe("ParentFixture");
    expect(getAttributes(ParentFixture)).toEqual(["name", "code", "child"]);
    expect(getAttributes(valid)).toEqual(["name", "code", "child"]);
    expect(Model.getAttributes(ParentFixture)).toEqual([
      "name",
      "code",
      "child",
    ]);
    expect(validatableProperties(ParentFixture)).toEqual(
      expect.arrayContaining(["name", "code", "child"])
    );

    const propValidation = validationFor(ParentFixture, "name");
    expect(propValidation).toBeDefined();
    expect(Object.keys(propValidation as Record<string, unknown>)).toEqual(
      expect.arrayContaining([ValidationKeys.REQUIRED])
    );
    expect(
      validationFor(ParentFixture, "name", ValidationKeys.REQUIRED)
    ).toBeDefined();
    expect(validationFor(ParentFixture)).toBeDefined();

    expect(getPropDesignTypes(ParentFixture, "name").designTypes).toEqual([
      String,
    ]);
    expect(getPropDesignTypes(ParentFixture, "child").designTypes).toEqual([
      ChildFixture,
    ]);
    expect(allowedTypes(ParentFixture, "name")).toEqual([String]);

    expect(isModel(valid)).toBe(true);
    expect(isModel({})).toBe(false);
    expect(Model.isModel(valid)).toBe(true);
    expect(isPropertyModel(valid, "child")).toBe(true);
    expect(isPropertyModel(valid, "name")).toBeUndefined();
    expect(
      isPropertyModel(new ParentFixture({ name: "x", code: "y" }), "child")
    ).toBe("ChildFixture");
    expect(
      Model.isPropertyModel(new ParentFixture({ name: "x", code: "y" }), "child")
    ).toBe("ChildFixture");

    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }

    expect(valid.hasErrors()).toBeUndefined();

    const invalid = new ParentFixture({ code: "c1" });
    const errors = invalid.hasErrors();
    expect(errors).toBeDefined();
    expect(Object.keys(errors as Record<string, unknown>)).toContain("name");

    const wrongType = new ParentFixture({ name: "x", code: 42 as any });
    expect(wrongType.hasErrors()).toBeDefined();

    const serialized = valid.serialize();
    expect(typeof serialized).toBe("string");
    const rebuilt = Model.deserialize(serialized);
    expect(rebuilt).toBeInstanceOf(ParentFixture);
    expect(valid.equals(rebuilt)).toBe(true);

    const built = Model.build<ParentFixture>(
      { name: "built", code: "c2" },
      "ParentFixture"
    );
    expect(built).toBeInstanceOf(ParentFixture);
    expect(built.name).toBe("built");
    expect(built.hasErrors()).toBeUndefined();

    for (const name of METADATA_STATICS) {
      expect((Metadata as any)[name]).toBeUndefined();
    }
  });
});
