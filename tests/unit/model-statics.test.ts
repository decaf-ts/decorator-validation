import "reflect-metadata";
import { it } from "@decaf-ts/for-testing";
import { prop } from "@decaf-ts/decoration";
import { model, Model, ModelArg } from "../../src";

describe("model decorator static preservation", () => {
  const symbolKey = Symbol("model-static");

  class StaticModelSource {
    static count = 1;
    static label = "model";
    static enabled = true;
    static [symbolKey] = "symbol-value";
    static method() {
      return `${this.label}:${this.count}`;
    }
    static bump() {
      this.count += 1;
      return this.count;
    }
    static get doubled() {
      return this.count * 2;
    }
    static set doubled(value: number) {
      (this as any).assigned = value;
    }
  }
  Object.defineProperty(StaticModelSource, "hidden", {
    value: 11,
    writable: false,
    enumerable: false,
    configurable: true,
  });
  const originalStaticModel = StaticModelSource;
  const StaticModel = model()(StaticModelSource) as typeof StaticModelSource;

  it("preserves primitives, symbols, accessors, methods, and descriptor attributes", () => {
    expect(Object.getOwnPropertyDescriptor(StaticModel, "count")).toEqual({
      value: 1,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    expect(Object.getOwnPropertyDescriptor(StaticModel, "label")?.value).toBe(
      "model"
    );
    expect(Object.getOwnPropertyDescriptor(StaticModel, "enabled")?.value).toBe(
      true
    );
    expect(
      Object.getOwnPropertyDescriptor(StaticModel, symbolKey)?.value
    ).toBe("symbol-value");
    expect(
      Object.getOwnPropertyDescriptor(StaticModel, symbolKey)?.enumerable
    ).toBe(true);
    expect(Object.getOwnPropertyDescriptor(StaticModel, "hidden")).toEqual({
      value: 11,
      writable: false,
      enumerable: false,
      configurable: true,
    });

    const methodDescriptor = Object.getOwnPropertyDescriptor(
      StaticModel,
      "method"
    );
    expect(methodDescriptor?.value).toBe(StaticModelSource.method);
    expect(methodDescriptor?.writable).toBe(true);
    expect(methodDescriptor?.enumerable).toBe(false);
    expect(methodDescriptor?.configurable).toBe(true);

    const accessorDescriptor = Object.getOwnPropertyDescriptor(
      StaticModel,
      "doubled"
    );
    expect(accessorDescriptor?.get).toBe(
      Object.getOwnPropertyDescriptor(StaticModelSource, "doubled")?.get
    );
    expect(accessorDescriptor?.set).toBe(
      Object.getOwnPropertyDescriptor(StaticModelSource, "doubled")?.set
    );
    expect(accessorDescriptor?.enumerable).toBe(false);
    expect(accessorDescriptor?.configurable).toBe(true);

    expect(StaticModel.method()).toBe("model:1");
    expect(StaticModel.doubled).toBe(2);
    StaticModel.doubled = 10;
    expect((StaticModel as any).assigned).toBe(10);
    expect((originalStaticModel as any).assigned).toBeUndefined();
  });

  it("uses the wrapper as the receiver for static method this writes", () => {
    expect(StaticModel.bump()).toBe(2);
    expect(StaticModel.count).toBe(2);
    expect(originalStaticModel.count).toBe(1);
    expect(Object.getOwnPropertyDescriptor(StaticModel, "count")?.value).toBe(2);
    expect(Object.getOwnPropertyDescriptor(originalStaticModel, "count")?.value).toBe(1);
  });

  it("sets a configurable wrapper name descriptor matching the original class name", () => {
    expect(Object.getOwnPropertyDescriptor(StaticModel, "name")).toEqual({
      value: "StaticModelSource",
      writable: false,
      enumerable: true,
      configurable: true,
    });
  });

  it("keeps inherited statics on a decorated base and its subclasses", () => {
    class BaseStatics {
      static baseValue = "base";
      static baseMethod() {
        return `base:${this.baseValue}`;
      }
    }
    class DecoratedBaseSource extends BaseStatics {
      static own = "own";
      constructor(public readonly arg?: string) {
        super();
      }
    }
    const originalDecoratedBase = DecoratedBaseSource;
    const DecoratedBase = model()(
      DecoratedBaseSource
    ) as typeof DecoratedBaseSource;

    expect(Object.getPrototypeOf(DecoratedBase)).toBe(Function.prototype);
    expect(DecoratedBase.baseValue).toBe("base");
    expect(
      Object.prototype.hasOwnProperty.call(DecoratedBase, "baseValue")
    ).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(DecoratedBase, "baseValue")?.value
    ).toBe("base");
    expect(DecoratedBase.baseMethod()).toBe("base:base");
    expect(DecoratedBase.own).toBe("own");

    class UndecoratedChild extends DecoratedBase {
      static childValue = "child";
      constructor(arg?: string) {
        super(arg);
      }
    }
    const undecoratedInstance = new UndecoratedChild("undecorated");
    expect(UndecoratedChild.baseValue).toBe("base");
    expect(UndecoratedChild.own).toBe("own");
    expect(UndecoratedChild.childValue).toBe("child");
    expect(undecoratedInstance).toBeInstanceOf(UndecoratedChild);
    expect(undecoratedInstance).toBeInstanceOf(DecoratedBase);
    expect(undecoratedInstance.arg).toBe("undecorated");

    @model()
    class DecoratedChild extends DecoratedBase {
      static childOnly = "decorated-child";
      constructor(arg?: string) {
        super(arg);
      }
    }
    const decoratedInstance = new DecoratedChild("decorated");
    expect(DecoratedChild.baseValue).toBe("base");
    expect(DecoratedChild.own).toBe("own");
    expect(DecoratedChild.childOnly).toBe("decorated-child");
    expect(decoratedInstance).toBeInstanceOf(DecoratedChild);
    expect(decoratedInstance).toBeInstanceOf(DecoratedBase);
    expect(decoratedInstance).toBeInstanceOf(originalDecoratedBase);
    expect(decoratedInstance.arg).toBe("decorated");
  });

  it("does not expose Reflect metadata owned by the original constructor", () => {
    class MetadataModelSource {
      static tag = "metadata-model";
      static describe() {
        return `tag:${this.tag}`;
      }
    }
    const sourceProperties = [{ key: "agents", type: "harness-agents" }];
    Reflect.defineMetadata(
      "self:properties_metadata",
      sourceProperties,
      MetadataModelSource
    );
    Reflect.defineMetadata("design:paramtypes", [String], MetadataModelSource);

    const Wrapped = model()(
      MetadataModelSource
    ) as typeof MetadataModelSource;

    expect(Object.getPrototypeOf(Wrapped)).toBe(Function.prototype);
    expect(
      Reflect.hasOwnMetadata("self:properties_metadata", Wrapped)
    ).toBe(false);
    expect(Reflect.hasMetadata("self:properties_metadata", Wrapped)).toBe(false);
    expect(
      Reflect.getMetadata("self:properties_metadata", Wrapped)
    ).toBeUndefined();
    expect(Reflect.hasOwnMetadata("design:paramtypes", Wrapped)).toBe(false);
    expect(Reflect.hasMetadata("design:paramtypes", Wrapped)).toBe(false);
    expect(Reflect.getMetadata("design:paramtypes", Wrapped)).toBeUndefined();

    expect(Wrapped.tag).toBe("metadata-model");
    expect(Wrapped.describe()).toBe("tag:metadata-model");
    expect(Object.prototype.hasOwnProperty.call(Wrapped, "tag")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(Wrapped, "tag")?.value).toBe(
      "metadata-model"
    );
    expect(
      Reflect.getMetadata("self:properties_metadata", MetadataModelSource)
    ).toEqual(sourceProperties);
  });

  it("does not expose Reflect metadata through repeated model wrapping", () => {
    class ComposedMetadataSource {
      static label = "composed";
    }
    const sourceProperties = [{ key: "agents", type: "harness-agents" }];
    Reflect.defineMetadata(
      "self:properties_metadata",
      sourceProperties,
      ComposedMetadataSource
    );

    const ModelFirst = model()(
      ComposedMetadataSource
    ) as typeof ComposedMetadataSource;
    const ModelOverModel = model()(ModelFirst) as typeof ComposedMetadataSource;

    expect(Reflect.hasMetadata("self:properties_metadata", ModelFirst)).toBe(
      false
    );
    expect(
      Reflect.hasMetadata("self:properties_metadata", ModelOverModel)
    ).toBe(false);
    expect(ModelOverModel.label).toBe("composed");
    expect(Object.prototype.hasOwnProperty.call(ModelOverModel, "label")).toBe(
      true
    );
    expect(
      Reflect.getMetadata("self:properties_metadata", ComposedMetadataSource)
    ).toEqual(sourceProperties);
  });

  it("supports instanceof, new, Model.get, and Model.build for model classes", () => {
    @model()
    class RegistryStaticModel extends Model {
      @prop()
      label!: string;

      static registryTag = "registry";
      static describeRegistry() {
        return this.registryTag;
      }

      constructor(arg?: ModelArg<RegistryStaticModel>) {
        super(arg);
      }
    }

    const instance = new RegistryStaticModel({ label: "direct" });
    expect(instance).toBeInstanceOf(RegistryStaticModel);
    expect(instance).toBeInstanceOf(Model);
    expect(instance.label).toBe("direct");
    expect(RegistryStaticModel.registryTag).toBe("registry");
    expect(RegistryStaticModel.describeRegistry()).toBe("registry");
    expect(Object.getOwnPropertyDescriptor(RegistryStaticModel, "name")).toEqual({
      value: "RegistryStaticModel",
      writable: false,
      enumerable: true,
      configurable: true,
    });

    expect(Model.get("RegistryStaticModel")).toBe(RegistryStaticModel);

    const builtByName = Model.build<RegistryStaticModel>(
      { label: "by-name" },
      "RegistryStaticModel"
    );
    expect(builtByName).toBeInstanceOf(RegistryStaticModel);
    expect(builtByName.label).toBe("by-name");

    const builtFromInstance = Model.build<RegistryStaticModel>(instance);
    expect(builtFromInstance).toBeInstanceOf(RegistryStaticModel);
    expect(builtFromInstance.label).toBe("direct");
  });

  it("reproduces the exact user repro: class A { static foo = 1; static bar() { return this === A; } } wrapped by @model()", () => {
    class A {
      static foo = 1;
      static bar() {
        return this === A;
      }
      static setFoo(value: number) {
        this.foo = value;
      }
    }
    const OriginalA = A;
    const WrappedA = model()(A) as typeof A;

    expect(Object.getOwnPropertyDescriptor(WrappedA, "foo")).toEqual({
      value: 1,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    expect(Object.getOwnPropertyDescriptor(WrappedA, "bar")).toBeDefined();
    expect(OriginalA.bar()).toBe(true);
    expect(WrappedA.bar()).toBe(false);

    WrappedA.setFoo(3);
    expect(WrappedA.foo).toBe(3);
    expect(Object.getOwnPropertyDescriptor(WrappedA, "foo")?.value).toBe(3);
    expect(OriginalA.foo).toBe(1);
  });

  it("reproduces the decorator-syntax user repro where the class binding is the wrapper", () => {
    @model()
    class ReproDecorated {
      static foo = 1;
      static bar() {
        return this === ReproDecorated;
      }
      static setFoo(value: number) {
        this.foo = value;
      }
    }

    expect(ReproDecorated.foo).toBe(1);
    expect(ReproDecorated.bar()).toBe(true);
    ReproDecorated.setFoo(4);
    expect(ReproDecorated.foo).toBe(4);
    expect(Object.getOwnPropertyDescriptor(ReproDecorated, "foo")?.value).toBe(
      4
    );
  });

  it("documents the private-static edge case: wrapper lacks the original private brand", () => {
    class PrivateStaticSource {
      static #secret = "private";
      static value = 5;
      static readSecret() {
        return this.#secret;
      }
      static get secretViaGetter() {
        return this.#secret;
      }
      static readDeclaringSecret() {
        return PrivateStaticSource.#secret;
      }
    }
    const WrappedPrivate = model()(
      PrivateStaticSource
    ) as typeof PrivateStaticSource;

    expect(WrappedPrivate.value).toBe(5);
    expect(PrivateStaticSource.readSecret()).toBe("private");
    expect(() => WrappedPrivate.readSecret()).toThrow(TypeError);
    expect(() => WrappedPrivate.secretViaGetter).toThrow(TypeError);
    expect(WrappedPrivate.readDeclaringSecret()).toBe("private");
  });

  it("audits methods relying on this === Original: this is the wrapper after wrapping", () => {
    class AuditSource {
      static identity() {
        return this;
      }
      static isOriginal() {
        return this === AuditSource;
      }
    }
    const OriginalAudit = AuditSource;
    const WrappedAudit = model()(AuditSource) as typeof AuditSource;

    expect(OriginalAudit.identity()).toBe(OriginalAudit);
    expect(OriginalAudit.isOriginal()).toBe(true);
    expect(WrappedAudit.identity()).toBe(WrappedAudit);
    expect(WrappedAudit.identity()).not.toBe(OriginalAudit);
    expect(WrappedAudit.isOriginal()).toBe(false);
  });
});
