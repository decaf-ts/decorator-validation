/**
 * @module decorator-validation/model/Builder/AttributeBuilder
 * @description Concrete fluent attribute builder exposed by the model builder.
 */
import { BuildableModel } from "./helpers";
import { ComparisonAttributeBuilder } from "./ComparisonAttributeBuilder";
import { DecorateOption } from "./types";

/**
 * @description Concrete attribute builder
 * @summary Combines the base, value and comparison builder capabilities and implements
 * {@link DecorateOption} so arbitrary property decorators can be attached to an attribute.
 * @class AttributeBuilder
 * @memberOf module:decorator-validation
 */
export class AttributeBuilder<
    M extends BuildableModel,
    N extends keyof M,
    T,
  >
  extends ComparisonAttributeBuilder<M, N, T>
  implements DecorateOption<M> {}
