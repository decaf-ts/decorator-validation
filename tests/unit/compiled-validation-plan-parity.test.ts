import { it } from "@decaf-ts/for-testing";
import { Metadata, prop } from "@decaf-ts/decoration";
import {
  AsyncValidator,
  COMPARISON_ERROR_MESSAGES,
  date,
  diff,
  email,
  eq,
  getValidationPlan,
  gt,
  gte,
  innerValidationDecorator,
  list,
  lt,
  lte,
  max,
  maxlength,
  min,
  minlength,
  model,
  Model,
  ModelArg,
  ModelErrorDefinition,
  option,
  password,
  PathProxyEngine,
  pattern,
  required,
  step,
  type,
  url,
  validate,
  validateDecorator,
  validateDecorators,
  Validation,
  ValidationKeys,
  validator,
  Validator,
  ValidatorOptions,
} from "../../src";

const PASSWORD_MESSAGE =
  "Must be at least 8 characters and contain one of number, lower and upper case letters, and special character (@$!%*?&_-.,)";

describe("Compiled validation plan parity", () => {
  @model()
  class ValidatorFamilyModel extends Model {
    @required()
    requiredField?: string;

    @min(10)
    minField?: number;

    @max(10)
    maxField?: number;

    @step(5)
    stepField?: number;

    @minlength(5)
    minlengthField?: string;

    @maxlength(5)
    maxlengthField?: string;

    @pattern(/^[a-z]+$/)
    patternField?: string;

    @email()
    emailField?: string;

    @url()
    urlField?: string;

    @password()
    passwordField?: string;

    @date("dd/MM/yyyy")
    dateField?: Date;

    @type(String)
    typeField?: string;

    @option(["alpha", "beta"])
    optionField?: string;

    @list(String)
    listField?: string[];

    @eq("otherField")
    eqField?: string;

    @diff("otherField")
    diffField?: string;

    @lt("limitField")
    ltField?: number;

    @lte("limitField")
    lteField?: number;

    @gt("limitField")
    gtField?: number;

    @gte("limitField")
    gteField?: number;

    @prop()
    otherField?: string;

    @prop()
    limitField?: number;

    constructor(model?: ModelArg<ValidatorFamilyModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  const familyErrorPayload: Record<string, any> = {
    requiredField: { [ValidationKeys.REQUIRED]: "This field is required" },
    minField: { [ValidationKeys.MIN]: "The minimum value is 10" },
    maxField: { [ValidationKeys.MAX]: "The maximum value is 10" },
    stepField: {
      [ValidationKeys.STEP]: "Invalid value. Not a step of 5",
    },
    minlengthField: {
      [ValidationKeys.MIN_LENGTH]: "The minimum length is 5",
    },
    maxlengthField: {
      [ValidationKeys.MAX_LENGTH]: "The maximum length is 5",
    },
    patternField: {
      [ValidationKeys.PATTERN]: "The value does not match the pattern",
    },
    emailField: { [ValidationKeys.EMAIL]: "The value is not a valid email" },
    urlField: { [ValidationKeys.URL]: "The value is not a valid URL" },
    passwordField: { [ValidationKeys.PASSWORD]: PASSWORD_MESSAGE },
    dateField: { [ValidationKeys.DATE]: "Invalid value. not a valid Date" },
    typeField: {
      [ValidationKeys.TYPE]: "Invalid type. Expected String, received number",
    },
    optionField: {
      [ValidationKeys.ENUM]: "Value is not allowed. Must be one of alpha,beta",
    },
    listField: { [ValidationKeys.LIST]: "Invalid list of String" },
    eqField: {
      [ValidationKeys.EQUALS]: "This field must be equal to field otherField",
    },
    diffField: {
      [ValidationKeys.DIFF]:
        "This field must be different from field otherField",
    },
    ltField: {
      [ValidationKeys.LESS_THAN]:
        "This field must be less than field limitField",
    },
    lteField: {
      [ValidationKeys.LESS_THAN_OR_EQUAL]:
        "This field must be less than or equal to field limitField",
    },
    gtField: {
      [ValidationKeys.GREATER_THAN]:
        "This field must be greater than field limitField",
    },
    gteField: {
      [ValidationKeys.GREATER_THAN_OR_EQUAL]:
        "This field must be greater than or equal to field limitField",
    },
  };
  const expectedFamilyErrors = new ModelErrorDefinition(familyErrorPayload);
  const familyAsyncPayload: Record<string, any> = {
    ...familyErrorPayload,
  };
  delete familyAsyncPayload.listField;
  const expectedFamilyAsyncErrors = new ModelErrorDefinition(
    familyAsyncPayload
  );

  const invalidFamilyPayload = {
    minField: 5,
    maxField: 15,
    stepField: 7,
    minlengthField: "abc",
    maxlengthField: "abcdef",
    patternField: "ABCD",
    emailField: "not-an-email",
    urlField: "not-a-url",
    passwordField: "weak",
    dateField: "new Date()",
    typeField: 123,
    optionField: "gamma",
    listField: [1, 2],
    eqField: "different",
    diffField: "reference",
    otherField: "reference",
    ltField: 20,
    lteField: 20,
    gtField: 5,
    gteField: 5,
    limitField: 10,
  };

  const validFamilyPayload = {
    requiredField: "present",
    minField: 10,
    maxField: 10,
    stepField: 10,
    minlengthField: "abcde",
    maxlengthField: "abcde",
    patternField: "abcde",
    emailField: "test@example.com",
    urlField: "https://example.com/path",
    passwordField: "ValidPass1!",
    dateField: new Date(2024, 0, 2),
    typeField: "text",
    optionField: "alpha",
    listField: ["a", "b"],
    eqField: "same",
    diffField: "different",
    otherField: "same",
    ltField: 1,
    lteField: 10,
    gtField: 20,
    gteField: 10,
    limitField: 10,
  };

  it("returns exact sync and async error snapshots for every validator family", async () => {
    const invalid = new ValidatorFamilyModel(
      invalidFamilyPayload as unknown as ModelArg<ValidatorFamilyModel>
    );

    const syncErrors = invalid.hasErrors();
    expect(syncErrors).toBeInstanceOf(ModelErrorDefinition);
    expect(syncErrors).toEqual(expectedFamilyErrors);
    expect(validate(invalid, false)).toEqual(expectedFamilyErrors);

    const asyncErrors = await (validate(invalid, true) as Promise<
      ModelErrorDefinition | undefined
    >);
    expect(asyncErrors).toEqual(expectedFamilyAsyncErrors);

    const valid = new ValidatorFamilyModel(validFamilyPayload);
    expect(valid.hasErrors()).toBeUndefined();
    expect(validate(valid, false)).toBeUndefined();
    await expect(validate(valid, true) as Promise<unknown>).resolves.toBeUndefined();
  });

  it("exposes compiled plan metadata for every property and rule", () => {
    const plan = getValidationPlan(ValidatorFamilyModel);
    expect(typeof plan.revision).toBe("number");
    expect(Array.isArray(plan.properties)).toBe(true);

    const typeProperty = plan.properties.find((p) => p.prop === "typeField");
    expect(typeProperty).toBeDefined();
    expect(typeProperty?.designTypes).toEqual([String]);
    expect(typeProperty?.designTypeNames).toEqual(["string"]);
    expect(typeProperty?.rules.map((r) => r.key)).toContain(
      ValidationKeys.TYPE
    );
    const typeRule = typeProperty?.rules.find(
      (r) => r.key === ValidationKeys.TYPE
    );
    expect(typeRule?.options.key).toBe(ValidationKeys.TYPE);

    const listProperty = plan.properties.find((p) => p.prop === "listField");
    expect(listProperty?.isListType).toBe(true);
    expect(listProperty?.hasListRule).toBe(true);
    const listRule = listProperty?.rules.find(
      (r) => r.key === ValidationKeys.LIST
    );
    expect(listRule?.list?.typesFlat).toEqual(["String"]);
    expect(listRule?.list?.allowedTypes).toEqual(["string"]);
  });

  @model()
  class LeafModel extends Model {
    @required()
    name?: string;

    constructor(model?: ModelArg<LeafModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class OtherLeafModel extends Model {
    @required()
    code?: string;

    constructor(model?: ModelArg<OtherLeafModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class NestedRootModel extends Model {
    @required()
    id?: string;

    @type(LeafModel)
    child?: LeafModel;

    @prop()
    maybeChild?: LeafModel;

    constructor(model?: ModelArg<NestedRootModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("preserves nested model error flattening in sync and async modes", async () => {
    const root = new NestedRootModel({
      id: "1",
      child: new LeafModel({ name: "" }),
      maybeChild: new LeafModel({ name: "" }),
    });
    const expected = new ModelErrorDefinition({
      "child.name": { [ValidationKeys.REQUIRED]: "This field is required" },
      "maybeChild.name": {
        [ValidationKeys.REQUIRED]: "This field is required",
      },
    });
    expect(root.hasErrors()).toEqual(expected);
    const asyncErrors = await (validate(root, true) as Promise<
      ModelErrorDefinition | undefined
    >);
    expect(asyncErrors).toEqual(expected);
  });

  @model()
  class ListRootModel extends Model {
    @list(LeafModel)
    children?: LeafModel[];

    @list(LeafModel, "Set")
    childrenSet?: Set<LeafModel>;

    @list([LeafModel, OtherLeafModel])
    multi?: (LeafModel | OtherLeafModel)[];

    @list(() => LeafModel)
    lazyChildren?: LeafModel[];

    @list([() => LeafModel, OtherLeafModel])
    lazyMulti?: (LeafModel | OtherLeafModel)[];

    constructor(model?: ModelArg<ListRootModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("preserves nested Array/Set lists, multi-type lists and lazy factories", async () => {
    const root = new ListRootModel();
    root.children = [new LeafModel({ name: "" })];
    root.childrenSet = new Set([new LeafModel({ name: "" })]);
    root.multi = [new LeafModel({ name: "" }), new OtherLeafModel({ code: "" })];
    root.lazyChildren = [new LeafModel({ name: "" })];
    root.lazyMulti = [1 as unknown as LeafModel];

    const listErrorPayload: Record<string, any> = {
      children: {
        list: [
          new ModelErrorDefinition({
            name: { [ValidationKeys.REQUIRED]: "This field is required" },
          }),
        ],
      },
      childrenSet: {
        list: [
          new ModelErrorDefinition({
            name: { [ValidationKeys.REQUIRED]: "This field is required" },
          }),
        ],
      },
      multi: {
        list: [
          new ModelErrorDefinition({
            name: { [ValidationKeys.REQUIRED]: "This field is required" },
          }),
          new ModelErrorDefinition({
            code: { [ValidationKeys.REQUIRED]: "This field is required" },
          }),
        ],
      },
      lazyChildren: {
        list: [
          new ModelErrorDefinition({
            name: { [ValidationKeys.REQUIRED]: "This field is required" },
          }),
        ],
      },
      lazyMulti: {
        list: "Invalid list of LeafModel,OtherLeafModel",
      },
    };
    const expected = new ModelErrorDefinition(listErrorPayload);
    const listErrorAsyncPayload: Record<string, any> = {
      ...listErrorPayload,
    };
    delete listErrorAsyncPayload.lazyMulti;
    const expectedAsync = new ModelErrorDefinition(listErrorAsyncPayload);

    expect(root.hasErrors()).toEqual(expected);
    const asyncErrors = await (validate(root, true) as Promise<
      ModelErrorDefinition | undefined
    >);
    expect(asyncErrors).toEqual(expectedAsync);
  });

  it("reports list element type errors and missing @list / wrong collection errors", async () => {
    const listTypeError = new ListRootModel({
      children: ["bad" as unknown as LeafModel],
    });
    const expectedListTypeError = new ModelErrorDefinition({
      children: { list: "Invalid list of LeafModel" },
    });
    expect(listTypeError.hasErrors()).toEqual(expectedListTypeError);
    await expect(
      validate(listTypeError, true) as Promise<unknown>
    ).resolves.toBeUndefined();

    @model()
    class ListDecoratorRulesModel extends Model {
      @prop()
      missingList?: LeafModel[];

      @list(LeafModel)
      wrongContainer?: LeafModel[];

      constructor(model?: ModelArg<ListDecoratorRulesModel>) {
        super(model);
        Model.fromObject(this, model);
      }
    }

    const rulesModel = new ListDecoratorRulesModel({
      missingList: [new LeafModel({ name: "ok" })],
      wrongContainer: "not-a-list" as unknown as LeafModel[],
    });
    const expected = new ModelErrorDefinition({
      missingList: {
        type: "Array or Set property 'missingList' requires a @list decorator",
      },
      wrongContainer: {
        type: "Property 'wrongContainer' must be either an Array or a Set",
      },
    });
    expect(rulesModel.hasErrors()).toEqual(expected);
    await expect(validate(rulesModel, true) as Promise<unknown>).resolves.toEqual(
      expected
    );
  });

  @model()
  class IgnoreParentModel extends Model {
    @required()
    parentValue?: string;

    @type(LeafModel)
    child?: LeafModel;

    @list(LeafModel)
    children?: LeafModel[];

    constructor(model?: ModelArg<IgnoreParentModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("honors propsToIgnore top-level and nested dotted prefixes in sync and async modes", async () => {
    const parent = new IgnoreParentModel({
      child: new LeafModel({ name: "" }),
      children: [new LeafModel({ name: "" })],
    });

    const childError = {
      [ValidationKeys.REQUIRED]: "This field is required",
    };
    const expectedNestedChildOnly = new ModelErrorDefinition({
      "child.name": childError,
      children: {
        list: [
          new ModelErrorDefinition({ name: childError }),
        ] as unknown as Record<string, string | undefined>,
      },
    });
    expect(
      validate(parent, false, "parentValue", "children.name")
    ).toEqual(
      new ModelErrorDefinition({
        "child.name": childError,
      })
    );
    expect(
      validate(parent, false, "child.name", "children")
    ).toEqual(
      new ModelErrorDefinition({
        parentValue: childError,
      })
    );
    expect(parent.hasErrors()).toEqual(
      new ModelErrorDefinition({
        parentValue: childError,
        "child.name": childError,
        children: {
          list: [
            new ModelErrorDefinition({ name: childError }),
          ] as unknown as Record<string, string | undefined>,
        },
      })
    );
    expect(expectedNestedChildOnly).toBeDefined();
    expect(parent.hasErrors("parentValue", "children.name")).toEqual(
      new ModelErrorDefinition({
        "child.name": childError,
      })
    );
    expect(
      parent.hasErrors("parentValue", "child.name", "children")
    ).toBeUndefined();
    await expect(
      validate(parent, true, "parentValue", "child.name", "children")
    ).resolves.toBeUndefined();
    await expect(
      validate(parent, true, "parentValue", "children")
    ).resolves.toEqual(
      new ModelErrorDefinition({
        "child.name": childError,
      })
    );
  });

  const PARENT_COMPARE_KEY = "parityParentCompare";

  @validator(PARENT_COMPARE_KEY)
  class ParentCompareValidator extends Validator {
    constructor() {
      super("parent compare failure");
    }

    hasErrors(value: any, options?: any, proxy?: any): string | undefined {
      const parentValue = proxy.getValueFromPath("../parentValue");
      return value === parentValue ? undefined : `${value}!=${parentValue}`;
    }
  }

  function compareParent() {
    return innerValidationDecorator(compareParent, PARENT_COMPARE_KEY, {
      message: "parent compare failure",
      description: "compares a value against its parent model",
      async: false,
    });
  }

  @model()
  class ProxyChildModel extends Model {
    @compareParent()
    value?: string;

    constructor(model?: ModelArg<ProxyChildModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class ParentProxyModel extends Model {
    @required()
    parentValue?: string;

    @type(ProxyChildModel)
    child?: ProxyChildModel;

    constructor(model?: ModelArg<ParentProxyModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("supports ../ parent traversal from the shared PathProxy in sync and async validation", async () => {
    expect(Validation.get(PARENT_COMPARE_KEY)).toBeInstanceOf(
      ParentCompareValidator
    );
    const ok = new ParentProxyModel({
      parentValue: "expected",
      child: new ProxyChildModel({ value: "expected" }),
    });
    expect(ok.hasErrors()).toBeUndefined();
    await expect(validate(ok, true) as Promise<unknown>).resolves.toBeUndefined();

    const bad = new ParentProxyModel({
      parentValue: "expected",
      child: new ProxyChildModel({ value: "actual" }),
    });
    const expected = new ModelErrorDefinition({
      "child.value": { [PARENT_COMPARE_KEY]: "actual!=expected" },
    });
    expect(bad.hasErrors()).toEqual(expected);
    await expect(validate(bad, true) as Promise<unknown>).resolves.toEqual(
      expected
    );
  });

  const captureCalls: Array<{
    key?: string;
    value: any;
    options?: any;
    proxy?: any;
  }> = [];
  const CAPTURE_KEY = "parityCapture";

  @validator(CAPTURE_KEY)
  class CaptureValidator extends Validator {
    constructor(message = "capture failure") {
      super(message);
    }

    hasErrors(value: any, options?: any, proxy?: any): string | undefined {
      captureCalls.push({ key: options?.key, value, options, proxy });
      if (options?.fail)
        return this.getMessage(options.message || this.message);
      return undefined;
    }
  }

  function capture(
    options: { fail?: boolean; message?: string; marker?: string } = {}
  ) {
    return innerValidationDecorator(capture, CAPTURE_KEY, {
      message: options.message || "capture failure",
      description: "captures validator invocation",
      async: false,
      fail: !!options.fail,
      marker: options.marker,
    });
  }

  @model()
  class CaptureModel extends Model {
    @prop()
    otherProp?: string;

    @capture({ fail: true, message: "capture message", marker: "m1" })
    captured?: string;

    constructor(model?: ModelArg<CaptureModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("passes compiled options (including key) and a PathProxy-shaped context to custom validators", () => {
    expect(Validation.get(CAPTURE_KEY)).toBeInstanceOf(CaptureValidator);
    captureCalls.length = 0;
    const model = new CaptureModel({
      otherProp: "other-value",
      captured: "val",
    });
    const errors = model.hasErrors();
    expect(errors).toEqual(
      new ModelErrorDefinition({
        captured: { [CAPTURE_KEY]: "capture message" },
      })
    );
    expect(captureCalls).toHaveLength(1);

    const call = captureCalls[0];
    expect(call.key).toBe(CAPTURE_KEY);
    expect(call.value).toBe("val");
    expect(call.options).toEqual({
      message: "capture message",
      description: "captures validator invocation",
      async: false,
      fail: true,
      marker: "m1",
      key: CAPTURE_KEY,
    });
    expect(typeof call.proxy?.getValueFromPath).toBe("function");
    expect(call.proxy.getValueFromPath("otherProp")).toBe("other-value");
    expect(Object.keys(call.proxy)).toEqual([]);
  });

  const delayedCalls: Array<{
    key?: string;
    value: any;
    options?: any;
    proxy?: any;
  }> = [];
  const DELAYED_KEY = "parityDelayed";

  interface DelayedOptions extends ValidatorOptions {
    delay?: number;
    fail?: boolean;
    reject?: string;
    rejectRaw?: any;
  }

  @validator(DELAYED_KEY)
  class DelayedValidator extends AsyncValidator<DelayedOptions> {
    constructor(message = "delayed failure") {
      super(message);
    }

    async hasErrors(
      value: any,
      options?: DelayedOptions,
      proxy?: any
    ): Promise<string | undefined> {
      delayedCalls.push({ key: options?.key, value, options, proxy });
      await new Promise((resolve) =>
        setTimeout(resolve, options?.delay ?? 1)
      );
      if (options?.rejectRaw !== undefined) throw options.rejectRaw;
      if (options?.reject) throw new Error(options.reject);
      if (options?.fail)
        return this.getMessage(options.message || this.message);
      return undefined;
    }
  }

  function delayed(
    options: {
      delay?: number;
      fail?: boolean;
      message?: string;
      reject?: string;
      rejectRaw?: any;
    } = {}
  ) {
    return innerValidationDecorator(delayed, DELAYED_KEY, {
      message: options.message || "delayed failure",
      description: "delayed async test validator",
      async: true,
      delay: options.delay ?? 1,
      fail: !!options.fail,
      reject: options.reject,
      rejectRaw: options.rejectRaw,
    });
  }

  @model()
  class AsyncOrderModel extends Model {
    @delayed({ delay: 20, fail: true, message: "first error" })
    first?: number;

    @delayed({ delay: 5, fail: true, message: "second error" })
    second?: number;

    @delayed({ delay: 1 })
    third?: number;

    constructor(model?: ModelArg<AsyncOrderModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("preserves async result ordering independent of completion timing", async () => {
    expect(Validation.get(DELAYED_KEY)).toBeInstanceOf(DelayedValidator);
    delayedCalls.length = 0;
    const model = new AsyncOrderModel({ first: 1, second: 2, third: 3 });
    const result = (await (validate(model, true) as Promise<
      ModelErrorDefinition | undefined
    >)) as ModelErrorDefinition;

    expect(result).toEqual(
      new ModelErrorDefinition({
        first: { [DELAYED_KEY]: "first error" },
        second: { [DELAYED_KEY]: "second error" },
      })
    );
    expect(Object.keys(result)).toEqual(["first", "second"]);
    expect(delayedCalls.map((call) => call.value)).toEqual([1, 2, 3]);
    expect(delayedCalls.every((call) => call.key === DELAYED_KEY)).toBe(true);
  });

  @model()
  class RejectModel extends Model {
    @delayed({ delay: 1, reject: "boom" })
    failing?: number;

    @delayed({ delay: 1, rejectRaw: "raw failure" })
    rawFail?: number;

    @delayed({ delay: 1, rejectRaw: "" })
    falsyFail?: number;

    constructor(model?: ModelArg<RejectModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("maps async rejections to error messages", async () => {
    const model = new RejectModel({
      failing: 1,
      rawFail: 2,
      falsyFail: 3,
    });
    const result = await (validate(model, true) as Promise<
      ModelErrorDefinition | undefined
    >);
    expect(result).toEqual(
      new ModelErrorDefinition({
        failing: "boom",
        rawFail: "raw failure",
        falsyFail: "Validation failed",
      })
    );
  });

  @model()
  class SyncSkipModel extends Model {
    @delayed({ delay: 1, fail: true, message: "must be skipped" })
    asyncField?: number;

    @required()
    syncField?: string;

    constructor(model?: ModelArg<SyncSkipModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("skips async rules without invoking their validator in sync mode", async () => {
    delayedCalls.length = 0;
    const model = new SyncSkipModel({ asyncField: 1 });
    const syncErrors = validate(model, false);
    expect(syncErrors).toEqual(
      new ModelErrorDefinition({
        syncField: { [ValidationKeys.REQUIRED]: "This field is required" },
      })
    );
    expect(delayedCalls).toHaveLength(0);

    const asyncErrors = await (validate(model, true) as Promise<
      ModelErrorDefinition | undefined
    >);
    expect(asyncErrors).toEqual(
      new ModelErrorDefinition({
        asyncField: { [DELAYED_KEY]: "must be skipped" },
        syncField: { [ValidationKeys.REQUIRED]: "This field is required" },
      })
    );
    expect(delayedCalls).toHaveLength(1);
  });

  @model()
  class AsyncLeafModel extends Model {
    @delayed({ delay: 1, fail: true, message: "leaf async failure" })
    leafField?: number;

    constructor(model?: ModelArg<AsyncLeafModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class AsyncContainerModel extends Model {
    @type(AsyncLeafModel)
    child?: AsyncLeafModel;

    @list(AsyncLeafModel)
    children?: AsyncLeafModel[];

    constructor(model?: ModelArg<AsyncContainerModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("preserves nested and list async errors and skips them in sync mode", async () => {
    const container = new AsyncContainerModel({
      child: new AsyncLeafModel({ leafField: 1 }),
      children: [new AsyncLeafModel({ leafField: 2 })],
    });

    expect(validate(container, false)).toBeUndefined();

    const expected = new ModelErrorDefinition({
      "child.leafField": { [DELAYED_KEY]: "leaf async failure" },
      children: {
        list: [
          new ModelErrorDefinition({
            leafField: { [DELAYED_KEY]: "leaf async failure" },
          }),
        ] as unknown as Record<string, string | undefined>,
      },
    });
    const result = await (validate(container, true) as Promise<
      ModelErrorDefinition | undefined
    >);
    expect(result).toEqual(expected);
  });

  @model()
  class MissingAsyncValidatorModel extends Model {
    @prop()
    value?: string;

    constructor(model?: ModelArg<MissingAsyncValidatorModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  @model()
  class MissingSyncValidatorModel extends Model {
    @prop()
    value?: string;

    constructor(model?: ModelArg<MissingSyncValidatorModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("preserves missing-validator error behavior including sync skip of async rules", () => {
    Metadata.set(
      MissingAsyncValidatorModel,
      `${ValidationKeys.REFLECT}.value.missingAsyncRule`,
      { message: "missing async", async: true }
    );
    Metadata.set(
      MissingSyncValidatorModel,
      `${ValidationKeys.REFLECT}.value.missingSyncRule`,
      { message: "missing sync", async: false }
    );

    const asyncMissing = new MissingAsyncValidatorModel({ value: "x" });
    expect(validate(asyncMissing, false)).toBeUndefined();
    expect(() => validate(asyncMissing, true)).toThrow(
      "Missing validator for missingAsyncRule"
    );

    const syncMissing = new MissingSyncValidatorModel({ value: "x" });
    expect(() => validate(syncMissing, false)).toThrow(
      "Missing validator for missingSyncRule"
    );
    expect(() => validate(syncMissing, true)).toThrow(
      "Missing validator for missingSyncRule"
    );

    const decorators = Metadata.validationFor(
      MissingSyncValidatorModel,
      "value"
    ) as Record<string, any>;
    expect(() =>
      validateDecorators(syncMissing, "value", "x", decorators, false)
    ).toThrow("Missing validator for missingSyncRule");
  });

  @model()
  class PublicApiModel extends Model {
    @required()
    @minlength(3)
    name?: string;

    @list(String)
    tags?: string[];

    constructor(model?: ModelArg<PublicApiModel>) {
      super(model);
      Model.fromObject(this, model);
    }
  }

  it("keeps validateDecorators and validateDecorator public APIs behavior-compatible", async () => {
    const model = new PublicApiModel({
      name: "ab",
      tags: [1 as unknown as string],
    });

    const nameDecorators = Metadata.validationFor(PublicApiModel, "name") as Record<
      string,
      any
    >;
    expect(
      validateDecorators(model, "name", model.name, nameDecorators, false)
    ).toEqual({ [ValidationKeys.MIN_LENGTH]: "The minimum length is 3" });
    expect(
      await (validateDecorators(
        model,
        "name",
        model.name,
        nameDecorators,
        true
      ) as Promise<any>)
    ).toEqual({ [ValidationKeys.MIN_LENGTH]: "The minimum length is 3" });

    const tagsDecorators = Metadata.validationFor(PublicApiModel, "tags") as Record<
      string,
      any
    >;
    expect(
      validateDecorators(model, "tags", model.tags, tagsDecorators, false)
    ).toEqual({ [ValidationKeys.LIST]: "Invalid list of String" });
    expect(
      await (validateDecorators(
        model,
        "tags",
        model.tags,
        tagsDecorators,
        true
      ) as Promise<any>)
    ).toBeUndefined();

    const viaValidate = validate(model, false) as ModelErrorDefinition;
    expect(viaValidate.name).toEqual({
      [ValidationKeys.MIN_LENGTH]: "The minimum length is 3",
    });
    expect(viaValidate.tags).toEqual({
      [ValidationKeys.LIST]: "Invalid list of String",
    });

    const emptyName = new PublicApiModel({ name: "" });
    expect(
      validateDecorator(
        emptyName,
        emptyName.name,
        { ...nameDecorators.required, key: ValidationKeys.REQUIRED },
        false
      )
    ).toBe("This field is required");
    expect(
      validateDecorator(
        emptyName,
        emptyName.name,
        { ...nameDecorators.minlength, key: ValidationKeys.MIN_LENGTH },
        false
      )
    ).toBe("The minimum length is 3");
  });

  it("preserves PathProxy invalid-path/property errors and repeated validation behavior", async () => {
    const proxy = PathProxyEngine.create({
      value: undefined,
      present: 1,
      nested: { value: "ok" },
    });
    expect(() => proxy.getValueFromPath("")).toThrow(
      "Invalid path argument. Expected non-empty string but received: ''"
    );
    expect(() => proxy.getValueFromPath(" ")).toThrow(
      "Invalid path argument. Expected non-empty string but received: ' '"
    );
    expect(() => proxy.getValueFromPath(123 as any)).toThrow(
      "Invalid path argument. Expected non-empty string but received: '123'"
    );
    expect(() => proxy.getValueFromPath("missing")).toThrow(
      "Failed to resolve path: property 'missing' does not exist."
    );
    expect(() => proxy.getValueFromPath("value")).toThrow(
      "Failed to resolve path value: property 'value' is invalid or does not exist."
    );
    expect(() => proxy.getValueFromPath("../missing")).toThrow(
      "Unable to access parent at level 1 for path '../missing': current context is not an object"
    );
    expect(
      proxy.getValueFromPath("nested.value")
    ).toBe("ok");

    const nullProxy = PathProxyEngine.create({ value: null });
    expect(() => nullProxy.getValueFromPath("value")).toThrow(
      COMPARISON_ERROR_MESSAGES.PROPERTY_INVALID
        .replace("{0}", "value")
        .replace("{1}", "value")
    );

    const wideTarget: Record<string, number> = {};
    for (let i = 0; i < 1105; i++) wideTarget[`k${i}`] = i;
    const wideProxy = PathProxyEngine.create(wideTarget);
    for (let i = 0; i < 1105; i++)
      expect(wideProxy.getValueFromPath(`k${i}`)).toBe(i);
    for (let i = 0; i < 10; i++)
      expect(wideProxy.getValueFromPath(`k${i}`)).toBe(i);
    expect(() => wideProxy.getValueFromPath("")).toThrow(
      "Invalid path argument. Expected non-empty string but received: ''"
    );

    @model()
    class RepeatedValidationModel extends Model {
      @eq("reference")
      value?: string;

      @prop()
      reference?: string;

      constructor(model?: ModelArg<RepeatedValidationModel>) {
        super(model);
        Model.fromObject(this, model);
      }
    }

    const repeated = new RepeatedValidationModel({
      value: "different",
      reference: "reference",
    });
    const expected = new ModelErrorDefinition({
      value: {
        [ValidationKeys.EQUALS]:
          "This field must be equal to field reference",
      },
    });
    for (let i = 0; i < 5; i++)
      expect(validate(repeated, false)).toEqual(expected);
    for (let i = 0; i < 5; i++)
      await expect(
        validate(repeated, true) as Promise<unknown>
      ).resolves.toEqual(expected);
  });
});
