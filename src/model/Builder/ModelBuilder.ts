/**
 * @module decorator-validation/model/Builder/ModelBuilder
 * @description Dynamic, fluent model builder implementation.
 */
import { ObjectAccumulator } from "typed-object-accumulator";
import {
  Constructor,
  DecoratorCategories,
  description,
  Metadata,
} from "@decaf-ts/decoration";
import { Model } from "../Model";
import { ModelArg } from "../types";
import { model } from "../decorators";
import { ExtendedMetadata } from "../../overrides/types";
import { Validation } from "../../validation/Validation";
import { AttributeBuilder } from "./AttributeBuilder";
import { ListAttributeBuilder } from "./ListAttributeBuilder";
import { BuildableModel } from "./helpers";

/**
 * @description Fluent dynamic model builder
 * @summary Collects model name/description, class decorators and typed attributes, then emits a
 * decorated model class with the corresponding validation metadata. Use
 * {@link ModelBuilder.builder} to start a new definition or {@link ModelBuilder.from} to derive
 * one from an existing model.
 * @class ModelBuilder
 * @memberOf module:decorator-validation
 */
export class ModelBuilder<
  M extends BuildableModel = BuildableModel,
> extends ObjectAccumulator<M> {
  private attributes: Map<keyof M, AttributeBuilder<M, keyof M, any>> =
    new Map();
  private _name?: string;
  private _description?: string;
  private _classDecorators: ClassDecorator[] = [];

  private _parent?: Constructor<M>;

  /**
   * @description Creates a builder and loads category-registered builder helpers
   * @summary Calls the `ObjectAccumulator` constructor, then reads the shared
   * `Metadata` `DecoratorCategories.MODEL_BUILDER` category and attaches every
   * registered function that is not already a method on the builder, bound to
   * this instance. Packages such as `@decaf-ts/db-decorators` register helpers
   * (`generated`, `hash`, `composed`, `composedFromKeys`, `version`,
   * `transient`) in that category at import time, which is how they become
   * available as fluent `ModelBuilder` methods.
   * @constructor
   * @memberOf module:decorator-validation
   */
  constructor() {
    super();
    const builders = Metadata.decorators(
      DecoratorCategories.MODEL_BUILDER
    ) as Record<string, unknown>;
    for (const [key, value] of Object.entries(builders)) {
      if (
        typeof value === "function" &&
        typeof (this as any)[key] !== "function"
      )
        (this as any)[key] = value.bind(this);
    }
  }

  setName(name: string) {
    this._name = name;
    return this;
  }

  description(desc: string) {
    this._description = desc;
    return this;
  }

  decorateClass(decorator: ClassDecorator) {
    this._classDecorators.push(decorator);
    return this;
  }

  private attribute<T, N extends keyof M>(attr: N, type: T) {
    const existing = this.attributes.get(attr);
    if (existing) {
      if ((existing as AttributeBuilder<M, N, T>).declaredType !== type)
        throw new Error(
          `Attribute "${String(attr)}" already exists with a different type`
        );
      return existing as AttributeBuilder<M, N, T>;
    }
    const attributeBuilder = new AttributeBuilder<M, N, T>(
      this,
      attr as any,
      type
    );
    this.attributes.set(attr, attributeBuilder);
    return attributeBuilder;
  }

  string<N extends keyof M>(attr: N) {
    return this.attribute(attr, String);
  }

  number<N extends keyof M>(attr: N) {
    return this.attribute(attr, Number);
  }

  date<N extends keyof M>(attr: N) {
    return this.attribute(attr, Date);
  }

  bigint<N extends keyof M>(attr: N) {
    return this.attribute(attr, BigInt);
  }

  instance<N extends keyof M>(clazz: Constructor<any>, attr: N) {
    return this.attribute(attr, clazz);
  }

  model<MM extends Model, N extends keyof M>(attr: N): ModelBuilder<MM> {
    const mm = new ModelBuilder<MM>();
    mm.build = new Proxy(mm.build, {
      apply: (target, thisArg, argArray: any[]) => {
        const built = Reflect.apply(target, thisArg, argArray);
        return this.instance(built, attr);
      },
    });
    return mm;
  }

  listOf<N extends keyof M>(
    attr: N,
    collection: "Array" | "Set" = "Array"
  ): ListAttributeBuilder<M, N> {
    const listType = (collection === "Set" ? Set : Array) as any;
    const attribute = this.attribute(attr, listType);
    return new ListAttributeBuilder(this, attribute, collection);
  }

  build(): Constructor<M> {
    if (!this._name) throw new Error("name is required");

    const Parent = this._parent ?? Model;
    class DynamicBuiltClass extends Parent {
      constructor(arg?: ModelArg<M>) {
        super(arg as any);
      }
    }

    Object.defineProperty(DynamicBuiltClass, "name", {
      value: this._name,
      writable: false,
    });

    for (const attribute of this.attributes.values()) {
      attribute.build(DynamicBuiltClass as Constructor<M>);
    }

    let result = model()(DynamicBuiltClass);
    for (const decorator of this._classDecorators) {
      const decorated = decorator(result) as Constructor<M> | undefined;
      if (decorated) result = decorated;
    }

    if (this._description)
      result = description(this._description)(result) as Constructor<M>;

    return result;
  }

  static builder<M extends BuildableModel = BuildableModel>() {
    return new ModelBuilder<M>();
  }

  static from<N extends Model, M extends ExtendedMetadata<N>>(
    meta: M,
    name?: string
  ): Constructor<N> {
    if (!meta) throw new Error("metadata is required");
    const builder = ModelBuilder.builder<N>();
    const derivedName = name ?? `GeneratedModel${Date.now()}`;
    builder.setName(derivedName);

    const properties = (meta as ExtendedMetadata<N>).properties || {};
    const validations = (meta as ExtendedMetadata<N>).validation || {};

    for (const [prop, designType] of Object.entries(properties)) {
      const attribute = (builder as any).attribute(
        prop as keyof N,
        (designType as Constructor) || Object
      ) as AttributeBuilder<N, keyof N, any>;
      const propValidation = (validations as any)[prop];
      if (propValidation) {
        for (const [key, validationMeta] of Object.entries(
          propValidation as Record<string, any>
        )) {
          const handler = (attribute as any)[key];
          if (typeof handler === "function") {
            handler.call(attribute, validationMeta);
            continue;
          }
          try {
            const decoratorFactory = Validation.decoratorFromKey(key);
            const decorator =
              typeof decoratorFactory === "function"
                ? decoratorFactory(validationMeta)
                : decoratorFactory;
            attribute.decorate(decorator);
          } catch {
            // ignore unknown decorators
          }
        }
      }
    }

    return builder.build();
  }
}
