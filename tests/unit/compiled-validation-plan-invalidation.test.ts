import { it } from "@decaf-ts/for-testing";
import { Metadata, prop } from "@decaf-ts/decoration";
import {
  getValidationPlan,
  minlength,
  model,
  Model,
  ModelArg,
  ModelErrorDefinition,
  required,
  validate,
  ValidationKeys,
} from "../../src";

describe("Compiled validation plan cache and invalidation", () => {
  it("exposes the decoration Metadata.revision getter used for plan keying", () => {
    expect(typeof (Metadata as any).revision).toBe("number");
    expect(Number.isFinite((Metadata as any).revision)).toBe(true);
  });

  @model()
  class StableModel extends Model {
    @required()
    value?: string;

    constructor(model?: ModelArg<StableModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("reuses the same plan while revision and constructor identity are unchanged", () => {
    const first = getValidationPlan(StableModel);
    for (let i = 0; i < 100; i++)
      expect(getValidationPlan(StableModel)).toBe(first);

    const model = new StableModel({ value: "present" });
    expect(model.hasErrors()).toBeUndefined();
    expect(getValidationPlan(StableModel)).toBe(first);

    const invalid = new StableModel({});
    for (let i = 0; i < 20; i++)
      expect(validate(invalid, false)).toEqual(
        new ModelErrorDefinition({
          value: { [ValidationKeys.REQUIRED]: "This field is required" },
        })
      );
    expect(getValidationPlan(StableModel)).toBe(first);
  });

  @model()
  class MutableModel extends Model {
    @prop()
    value?: string;

    constructor(model?: ModelArg<MutableModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("invalidates on Metadata.set, advancing revision and applying new rules", () => {
    const initial = getValidationPlan(MutableModel);
    expect(initial.properties.map((p) => p.prop)).toContain("value");
    expect(new MutableModel({ value: "" }).hasErrors()).toBeUndefined();

    const afterRequired = getValidationPlan(MutableModel);
    expect(afterRequired).toBe(initial);

    Metadata.set(MutableModel, `${ValidationKeys.REFLECT}.value.required`, {
      message: "Must be set",
      async: false,
    });

    const withRequired = getValidationPlan(MutableModel);
    expect(withRequired).not.toBe(initial);
    expect(withRequired.revision).toBeGreaterThan(initial.revision);
    expect(withRequired.revision).toBe((Metadata as any).revision);
    expect(new MutableModel({ value: "" }).hasErrors()).toEqual(
      new ModelErrorDefinition({
        value: { [ValidationKeys.REQUIRED]: "Must be set" },
      })
    );
    expect(getValidationPlan(MutableModel)).toBe(withRequired);

    Metadata.set(
      MutableModel,
      `${ValidationKeys.REFLECT}.value.required`,
      { message: "Changed message", async: false }
    );
    const withChangedRule = getValidationPlan(MutableModel);
    expect(withChangedRule).not.toBe(withRequired);
    expect(withChangedRule.revision).toBeGreaterThan(withRequired.revision);
    expect(new MutableModel({ value: "" }).hasErrors()).toEqual(
      new ModelErrorDefinition({
        value: { [ValidationKeys.REQUIRED]: "Changed message" },
      })
    );

    Metadata.set(
      MutableModel,
      `${ValidationKeys.REFLECT}.value.minlength`,
      { minlength: 4, message: "Too short", async: false }
    );
    const withAddedRule = getValidationPlan(MutableModel);
    expect(withAddedRule).not.toBe(withChangedRule);
    expect(withAddedRule.revision).toBeGreaterThan(withChangedRule.revision);
    expect(new MutableModel({ value: "ab" }).hasErrors()).toEqual(
      new ModelErrorDefinition({
        value: { [ValidationKeys.MIN_LENGTH]: "Too short" },
      })
    );
    expect(new MutableModel({ value: "abcd" }).hasErrors()).toBeUndefined();
    expect(getValidationPlan(MutableModel)).toBe(withAddedRule);
  });

  @model()
  class BaseOne extends Model {
    @required()
    one?: string;

    constructor(model?: ModelArg<BaseOne>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class BaseTwo extends Model {
    @required()
    two?: string;

    constructor(model?: ModelArg<BaseTwo>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class ProtoChild extends BaseOne {
    @prop()
    childField?: string;

    constructor(model?: ModelArg<ProtoChild>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("invalidates when the constructor prototype chain changes", () => {
    const before = getValidationPlan(ProtoChild);
    expect(before.properties.map((p) => p.prop)).toEqual(
      expect.arrayContaining(["one", "childField"])
    );
    expect(before.properties.map((p) => p.prop)).not.toContain("two");
    expect(new ProtoChild({ childField: "x" }).hasErrors()).toEqual(
      new ModelErrorDefinition({
        one: { [ValidationKeys.REQUIRED]: "This field is required" },
      })
    );

    const canonicalChild = Metadata.constr(ProtoChild as any) as any;
    expect(canonicalChild).toBeDefined();
    const originalParent = Object.getPrototypeOf(canonicalChild);
    Object.setPrototypeOf(canonicalChild, BaseTwo);
    try {
      const after = getValidationPlan(ProtoChild);
      expect(after).not.toBe(before);
      expect(after.properties.map((p) => p.prop)).toEqual(
        expect.arrayContaining(["two", "childField"])
      );
      expect(after.properties.map((p) => p.prop)).not.toContain("one");
      expect(
        new ProtoChild({ two: "present", childField: "x" }).hasErrors()
      ).toBeUndefined();
      expect(new ProtoChild({ childField: "x" }).hasErrors()).toEqual(
        new ModelErrorDefinition({
          two: { [ValidationKeys.REQUIRED]: "This field is required" },
        })
      );
      const settled = getValidationPlan(ProtoChild);
      expect(settled).not.toBe(before);
      expect(settled.properties.map((p) => p.prop)).toContain("two");
      expect(getValidationPlan(ProtoChild)).toBe(settled);
    } finally {
      Object.setPrototypeOf(canonicalChild, originalParent);
    }

    const restored = getValidationPlan(ProtoChild);
    expect(restored).not.toBe(before);
    expect(restored.properties.map((p) => p.prop)).toContain("one");
    expect(restored.properties.map((p) => p.prop)).not.toContain("two");
  });

  @model()
  class AncestorBaseOne extends Model {
    @required()
    fromBaseOne?: string;

    constructor(model?: ModelArg<AncestorBaseOne>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class AncestorBaseTwo extends Model {
    @required()
    fromBaseTwo?: string;

    constructor(model?: ModelArg<AncestorBaseTwo>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  class MiddleAncestor extends AncestorBaseOne {}

  @model()
  class LeafAncestor extends MiddleAncestor {
    @prop()
    leafField?: string;

    constructor(model?: ModelArg<LeafAncestor>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("invalidates cached leaf plans when an ancestor prototype changes", () => {
    const before = getValidationPlan(LeafAncestor);
    expect(before.properties.map((p) => p.prop)).toContain("fromBaseOne");
    expect(before.properties.map((p) => p.prop)).not.toContain("fromBaseTwo");

    Object.setPrototypeOf(MiddleAncestor, AncestorBaseTwo);
    try {
      const after = getValidationPlan(LeafAncestor);
      expect(after).not.toBe(before);
      expect(after.properties.map((p) => p.prop)).toContain("fromBaseTwo");
      expect(after.properties.map((p) => p.prop)).not.toContain(
        "fromBaseOne"
      );
      expect(new LeafAncestor({ fromBaseTwo: "ok" }).hasErrors()).toBeUndefined();
      expect(new LeafAncestor({}).hasErrors()).toEqual(
        new ModelErrorDefinition({
          fromBaseTwo: {
            [ValidationKeys.REQUIRED]: "This field is required",
          },
        })
      );
    } finally {
      Object.setPrototypeOf(MiddleAncestor, AncestorBaseOne);
    }
  });

  @model()
  class RenameModel extends Model {
    @required()
    value?: string;

    constructor(model?: ModelArg<RenameModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("invalidates when the constructor is renamed", () => {
    const before = getValidationPlan(RenameModel);
    expect(before.properties.map((p) => p.prop)).toContain("value");
    expect(new RenameModel({}).hasErrors()).toEqual(
      new ModelErrorDefinition({
        value: { [ValidationKeys.REQUIRED]: "This field is required" },
      })
    );

    const canonicalRename = Metadata.constr(RenameModel as any) as any;
    expect(canonicalRename).toBeDefined();
    Object.defineProperty(canonicalRename, "name", {
      value: "RenamedValidationModel",
      configurable: true,
    });

    const after = getValidationPlan(RenameModel);
    expect(after).not.toBe(before);
    expect(after.properties).toEqual([]);
    expect(new RenameModel({}).hasErrors()).toBeUndefined();
    const settled = getValidationPlan(RenameModel);
    expect(settled).not.toBe(before);
    expect(settled.properties).toEqual([]);
    expect(getValidationPlan(RenameModel)).toBe(settled);
  });

  @model()
  class RuleShapeModel extends Model {
    @required("custom required")
    @minlength(3)
    value?: string;

    constructor(model?: ModelArg<RuleShapeModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("compiles rule options once, including key and custom messages", () => {
    const plan = getValidationPlan(RuleShapeModel);
    const property = plan.properties.find((p) => p.prop === "value");
    expect(property).toBeDefined();
    const requiredRule = property?.rules.find(
      (rule) => rule.key === ValidationKeys.REQUIRED
    );
    expect(requiredRule?.async).toBe(false);
    expect(requiredRule?.options).toEqual(
      expect.objectContaining({
        key: ValidationKeys.REQUIRED,
        message: "custom required",
        async: false,
      })
    );
    const minlengthRule = property?.rules.find(
      (rule) => rule.key === ValidationKeys.MIN_LENGTH
    );
    expect(minlengthRule?.options).toEqual(
      expect.objectContaining({
        key: ValidationKeys.MIN_LENGTH,
        minlength: 3,
      })
    );
  });
});
