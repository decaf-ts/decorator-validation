import { it } from "@decaf-ts/for-testing";
import { list, model, Model, ModelArg, type } from "../../src";
import { prop } from "@decaf-ts/decoration";

/**
 * `Model.fromModel` must preserve explicit `null` values from the builder
 * input: the framework uses `null` to clear a property on update, while
 * `undefined`/omitted means "keep the current/default value". A null in a
 * nested-model property must stay null, not be rebuilt into an empty model.
 */

@model()
class FromModelInner extends Model {
  @prop()
  id?: string;

  @prop()
  name?: string;

  constructor(arg?: ModelArg<FromModelInner>) {
    super(arg);
  }
}

@model()
class FromModelOuter extends Model {
  @prop()
  scalar?: string | null;

  @prop()
  @type(FromModelInner)
  inner?: FromModelInner | null;

  @list(FromModelInner)
  children?: (FromModelInner | string)[] | null;

  constructor(arg?: ModelArg<FromModelOuter>) {
    super(arg);
  }
}

@model()
class FromModelDefaults extends Model {
  @prop()
  prop1: string = "default";

  @prop()
  prop2?: string;

  constructor(arg?: ModelArg<FromModelDefaults>) {
    super(arg);
  }
}

describe("Model.fromModel null handling", () => {
  beforeAll(() => Model.setBuilder(Model.fromModel));

  afterAll(() => Model.setBuilder());

  it("preserves an explicit null scalar from the input", () => {
    const m = new FromModelOuter({ scalar: null } as any);
    expect("scalar" in m).toBe(true);
    expect(m.scalar).toBeNull();
  });

  it("keeps the default when the input is undefined or omitted", () => {
    const omitted = new FromModelDefaults({});
    expect(omitted.prop1).toBe("default");

    const explicitUndefined = new FromModelDefaults({
      prop1: undefined,
    } as any);
    expect(explicitUndefined.prop1).toBe("default");
  });

  it("keeps the current value when the input is undefined", () => {
    const m = new FromModelDefaults({ prop1: "set" } as any);
    Model.fromModel(m, { prop1: undefined } as any);
    expect(m.prop1).toBe("set");
  });

  it("preserves an explicit null nested relation instead of building an empty model", () => {
    const m = new FromModelOuter({ inner: null } as any);
    expect(m.inner).toBeNull();
    expect(m.inner).not.toBeInstanceOf(FromModelInner);
  });

  it("preserves an explicit null list instead of turning it into an array", () => {
    const m = new FromModelOuter({ children: null } as any);
    expect(m.children).toBeNull();
  });

  it("still builds defined nested model objects", () => {
    const m = new FromModelOuter({ inner: { id: "i1", name: "inner" } });
    expect(m.inner).toBeInstanceOf(FromModelInner);
    expect(m.inner?.name).toBe("inner");
  });

  it("still builds list items", () => {
    const m = new FromModelOuter({ children: [{ id: "c1", name: "child" }] });
    expect(Array.isArray(m.children)).toBe(true);
    expect(m.children![0]).toBeInstanceOf(FromModelInner);
  });

  it("applies explicit nulls over existing values through Model.fromModel", () => {
    const m = new FromModelOuter({
      scalar: "value",
      inner: { id: "i1", name: "n" },
    });
    Model.fromModel(m, { scalar: null, inner: null } as any);
    expect(m.scalar).toBeNull();
    expect(m.inner).toBeNull();
  });
});
