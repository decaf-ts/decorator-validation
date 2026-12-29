/**
 * @module decorator-validation/model/Builder/BaseAttributeBuilder
 * @description Base class for fluent attribute builders used by the dynamic model builder.
 */
import {
  Constructor,
  DecorationKeys,
  DecoratorCategories,
  description,
  Metadata,
  prop,
} from "@decaf-ts/decoration";
import type { ModelBuilder } from "./ModelBuilder";
import type { BuildableModel } from "./helpers";

/**
 * @description Shared attribute-builder base
 * @summary Holds the owning {@link ModelBuilder}, the attribute name and declared type, and
 * applies decorators/description metadata when the model is built.
 * @class BaseAttributeBuilder
 * @memberOf module:decorator-validation
 */
export class BaseAttributeBuilder<
  M extends BuildableModel,
  N extends keyof M,
  T,
> {
  /**
   * @description Creates an attribute builder and loads category-registered helpers
   * @summary Stores the owning `ModelBuilder`, attribute name, and declared type,
   * then reads the shared `Metadata` `DecoratorCategories.ATTRIBUTE_BUILDER`
   * category and attaches every registered function that is not already a method
   * on the builder, bound to this attribute builder instance.
   * @param {ModelBuilder<M>} parent - The owning model builder
   * @param {N} attr - The attribute name being built
   * @param {T} declaredType - The declared runtime type of the attribute
   * @constructor
   * @memberOf module:decorator-validation
   */
  constructor(
    protected parent: ModelBuilder<M>,
    readonly attr: N,
    readonly declaredType: T
  ) {
    const builders = Metadata.decorators(
      DecoratorCategories.ATTRIBUTE_BUILDER
    ) as Record<string, unknown>;
    for (const [key, value] of Object.entries(builders)) {
      if (
        typeof value === "function" &&
        typeof (this as any)[key] !== "function"
      )
        (this as any)[key] = value.bind(this);
    }
  }

  private decorators: PropertyDecorator[] = [];

  decorate(...decorators: PropertyDecorator[]): ModelBuilder<M> {
    for (const decorator of decorators) {
      if (this.decorators.includes(decorator))
        throw new Error(`Decorator "${decorator}" has already been used`);
      this.decorators.push(decorator);
    }
    return this.parent;
  }

  undecorate(...decorators: PropertyDecorator[]) {
    for (const decorator of decorators) {
      const index = this.decorators.indexOf(decorator);
      if (index < 0)
        throw new Error(
          `Decorator "${decorator}" is not applied to ${String(this.attr)}`
        );
      this.decorators.splice(index, 1);
    }
    return this.parent;
  }

  description(desc: string) {
    return this.decorate(description(desc));
  }

  /**
   * Applies the attribute metadata and decorators to the provided constructor.
   */
  build(constructor: Constructor<M>): void {
    const target = constructor.prototype;
    const propKey = this.attr as string | symbol;

    if (!Object.getOwnPropertyDescriptor(target, propKey)) {
      Object.defineProperty(target, propKey, {
        configurable: true,
        enumerable: true,
        writable: true,
        value: undefined,
      });
    }

    if (this.declaredType) {
      Reflect.defineMetadata(
        DecorationKeys.DESIGN_TYPE,
        this.declaredType,
        target,
        propKey
      );
    }

    prop()(target, propKey as any);

    this.decorators.forEach((decorator) => {
      try {
        decorator(target, propKey);
      } catch (e: unknown) {
        throw new Error(
          `Failed to apply decorator to property "${String(this.attr)}": ${e}`,
          { cause: e }
        );
      }
    });
  }
}
