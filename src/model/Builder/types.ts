/**
 * @module decorator-validation/model/Builder/types
 * @description Shared types for the dynamic model builder.
 */
import type { Model } from "../Model";
import type { ModelBuilder } from "./ModelBuilder";

/**
 * @description Builder contract for attaching arbitrary property decorators
 * @typedef {Object} DecorateOption
 * @property {function(...PropertyDecorator[]): ModelBuilder<M>} decorate - attaches decorators
 * @memberOf module:decorator-validation
 */
export interface DecorateOption<M extends Model> {
  decorate(...decorators: PropertyDecorator[]): ModelBuilder<M>;
}
