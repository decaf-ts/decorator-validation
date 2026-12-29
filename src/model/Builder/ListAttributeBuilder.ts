/**
 * @module decorator-validation/model/Builder/ListAttributeBuilder
 * @description Fluent builder for list/set attributes of primitive or model elements.
 */
import { Constructor } from "@decaf-ts/decoration";
import { AttributeBuilder } from "./AttributeBuilder";
import { BuildableModel } from "./helpers";
import { ModelBuilder } from "./ModelBuilder";

/**
 * @description Fluent list/set element builder
 * @summary Configures the element type of an array or set attribute through `ofPrimitives` or
 * `ofModel`, returning the owning {@link ModelBuilder} (or a new model builder for elements).
 * @class ListAttributeBuilder
 * @memberOf module:decorator-validation
 */
export class ListAttributeBuilder<M extends BuildableModel, N extends keyof M> {
  constructor(
    private readonly parent: ModelBuilder<M>,
    private readonly attribute: AttributeBuilder<M, N, any>,
    private readonly collection: "Array" | "Set"
  ) {}

  ofPrimitives(
    clazz:
      | Constructor
      | (() => Constructor)
      | (Constructor | (() => Constructor))[],
    message?: string
  ): ModelBuilder<M> {
    this.attribute.list(clazz, this.collection, message);
    return this.parent;
  }

  ofModel<MM extends BuildableModel>(): ModelBuilder<MM> {
    const nestedBuilder = ModelBuilder.builder<MM>();
    const originalBuild = nestedBuilder.build;
    let cachedConstructor: Constructor<MM> | undefined;

    const factory = (() => {
      return function () {
        if (!cachedConstructor) {
          cachedConstructor = Reflect.apply(
            originalBuild,
            nestedBuilder,
            []
          ) as Constructor<MM>;
        }
        return cachedConstructor;
      };
    })();

    this.attribute.list(factory as any, this.collection);

    nestedBuilder.build = new Proxy(originalBuild, {
      apply: (
        target: () => Constructor<M>,
        thisArg: ModelBuilder<MM>,
        argArray: any[]
      ): ModelBuilder<M> => {
        cachedConstructor = Reflect.apply(target, thisArg, argArray) as
          | Constructor<MM>
          | undefined;
        return this.parent;
      },
    });

    return nestedBuilder;
  }
}
