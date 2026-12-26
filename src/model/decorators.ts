import { bindModelPrototype, construct } from "./construction";
import { ModelKeys } from "../utils/constants";
import { Model } from "./Model";
import {
  Decoration,
  inheritConstructorStatics,
  metadata,
} from "@decaf-ts/decoration";
import { installDecoratorValidation } from "../extensions";

/**
 * @description Base decorator for model classes.
 * @summary This decorator wraps the original constructor to bind the Model prototype, run a builder function, and register the model. The wrapper keeps `original.prototype` for `instanceof`, copies `original`'s static members along its constructor-prototype chain onto the wrapper as own statics via {@link inheritConstructorStatics} without linking the wrapper's constructor prototype chain, and redefines `name` with a non-writable, configurable descriptor matching the original class name.
 *
 * Static preservation notes:
 * - The wrapper `name` descriptor is `configurable: true` so subsequent metadata writes can redefine it without throwing.
 * - Copied static methods are the same function objects, so `this` at call time is the wrapper constructor, not the original class. Static reads and writes target the wrapper's copied own statics and are visible through the exported decorated model.
 * - Private static fields still require referencing the declaring class explicitly, because the wrapper lacks the original class's private brand and `this.#privateStatic` throws.
 * @param {any} original The original constructor of the class.
 * @returns {any} The new constructor with added model functionality and inherited statics.
 * @function modelBaseDecorator
 * @category Class Decorators
 * @memberOf module:decorator-validation
 */
export function modelBaseDecorator(original: any) {
  installDecoratorValidation();
  // the new constructor behaviour
  const newConstructor: any = function (...args: any[]) {
    const instance: ReturnType<typeof original> = construct(original, ...args);

    // When invoked as super() in a decorated subclass, returning an object from a plain function binds `this` to the base instance,
    // causing subclass instances to retain the base prototype and have their constructor resolve to the base model.
    // Re‑attaching the most‑derived prototype preserves per‑model metadata identity.
    const target: any =
      typeof new.target === "function" ? new.target : newConstructor;
    const targetPrototype = target.prototype;
    if (
      targetPrototype &&
      Object.getPrototypeOf(instance) !== targetPrototype
    )
      Object.setPrototypeOf(instance, targetPrototype);

    bindModelPrototype(instance);

    // run a builder function if defined with the first argument (The ModelArg)
    const builder = Model.getBuilder();
    if (builder) builder(instance, args.length ? args[0] : undefined);

    return instance;
  };

  // copy prototype so instanceof operator still works
  newConstructor.prototype = original.prototype;

  // inherit static methods/properties from the original class
  inheritConstructorStatics(newConstructor, original);

  // Sets the proper constructor name for type verification
  Object.defineProperty(newConstructor, "name", {
    writable: false,
    enumerable: true,
    configurable: true,
    value: original.prototype.constructor.name,
  });

  metadata(ModelKeys.CONSTRUCTOR, original)(newConstructor);

  Model.register(newConstructor, original.name);
  // return new constructor (will override original)
  return newConstructor;
}

/**
 * @summary Defines a class as a Model class
 * @description
 *
 * - Registers the class under the model registry so it can be easily rebuilt;
 * - Overrides the class constructor;
 * - Runs the global {@link ModelBuilderFunction} if defined;
 *
 * @function model
 *
 * @category Class Decorators
 */
export function model() {
  const key = ModelKeys.MODEL;
  return Decoration.for(key).define(modelBaseDecorator).apply();
}

/**
 * @summary Defines the hashing algorithm to use on the model
 * @description
 *
 * - Registers the class under the model registry so it can be easily rebuilt;
 * - Overrides the class constructor;
 * - Runs the global {@link ModelBuilderFunction} if defined;
 *
 * @param {string} algorithm the algorithm to use
 *
 * @function hashedBy
 *
 * @category Class Decorators
 */
export function hashedBy(algorithm: string, ...args: any[]) {
  return metadata(ModelKeys.HASHING, {
    algorithm: algorithm,
    args: args,
  });
}

/**
 * @summary Defines the serialization algorithm to use on the model
 *
 * @param {string} serializer the algorithm to use
 *
 * @function serializedBy
 *
 * @category Class Decorators
 */
export function serializedBy(serializer: string, ...args: any[]) {
  return metadata(ModelKeys.SERIALIZATION, {
    serializer: serializer,
    args: args,
  });
}
