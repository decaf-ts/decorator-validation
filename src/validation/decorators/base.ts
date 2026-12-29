/**
 * @module decorator-validation/validation/decorators/base
 * @description Shared base helpers for validation decorator factories.
 */
import { apply, propMetadata } from "@decaf-ts/decoration";
import { ASYNC_META_KEY } from "../../constants";
import { Validation } from "../Validation";
import { ValidationKeys } from "../Validators/constants";

/**
 * @description Combined property decorator factory for metadata and attribute marking
 * @summary Creates a decorator that both marks a property as a model attribute and assigns metadata to it
 *
 * @template V
 * @param {PropertyDecorator} decorator - The metadata key
 * @param {string} key - The metadata key
 * @param {V} value - The metadata value to associate with the property
 * @return {Function} - Combined decorator function
 * @function validationMetadata
 * @category Property Decorators
 */
export function validationMetadata<V>(
  decorator: unknown,
  key: string,
  value: V
) {
  return apply(propMetadata(key, value));
}

/**
 * @description Builds a property decorator that registers and writes validation metadata
 * @summary Registers the decorator factory under `key` in the shared `Metadata`
 * `DecoratorCategories.DECORATORS` category and applies the metadata payload at the
 * `ValidationKeys.REFLECT` path for the property. The `Metadata` statics are installed at
 * package import time via `src/overrides/overrides.ts`; no explicit installer is required.
 * @param {function(...any): unknown} dec - The decorator factory to associate with the key
 * @param {string} key - The validation key
 * @param {object} meta - The metadata payload to write
 * @return {PropertyDecorator} The resulting property decorator
 * @function innerValidationDecorator
 * @memberOf module:decorator-validation
 */
export function innerValidationDecorator(
  dec: (...args: any[]) => unknown,
  key: string,
  meta: object
) {
  Validation.registerDecorator(key, dec as (...args: any[]) => PropertyDecorator);
  return function innerValidationDecorator(obj: object, prop: string | symbol) {
    return validationMetadata(
      dec,
      `${ValidationKeys.REFLECT}.${String(prop)}.${key}`,
      meta
    )(obj as object, prop);
  };
}

/**
 * @description Marks a model class for asynchronous validation
 * @summary Sets the async metadata flag on the class so `hasErrors()` returns a `Promise`.
 * @return {ClassDecorator} The asynchronous model class decorator
 * @function async
 * @category Class Decorators
 * @memberOf module:decorator-validation
 */
export function async() {
  return (model: object): void => {
    if (!Object.prototype.hasOwnProperty.call(model, ASYNC_META_KEY))
      Reflect.set(model, ASYNC_META_KEY, true);
  };
}
