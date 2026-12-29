import { Validator } from "./Validators/Validator";
import { IValidatorRegistry, ValidatorDefinition } from "./types";
import { ValidatorRegistry } from "./Validators/ValidatorRegistry";
import { ValidationKeys } from "./Validators/constants";
import { DecoratorCategories, Metadata } from "@decaf-ts/decoration";

/**
 * @summary Static class acting as a namespace for the Validation
 *
 * @class Validation
 * @static
 *
 * @category Validation
 */
export class Validation {
  private static actingValidatorRegistry?: IValidatorRegistry<Validator> =
    undefined;

  private constructor() {}

  /**
   * @summary Defines the acting ValidatorRegistry
   *
   * @param {IValidatorRegistry} validatorRegistry the new implementation of the validator Registry
   * @param {function(Validator): Validator} [migrationHandler] the method to map the validator if required;
   */
  static setRegistry(
    validatorRegistry: IValidatorRegistry<Validator>,
    migrationHandler?: (validator: Validator) => Validator
  ) {
    if (migrationHandler && Validation.actingValidatorRegistry)
      Validation.actingValidatorRegistry.getKeys().forEach((k: string) => {
        const validator = validatorRegistry.get(k);
        if (validator) validatorRegistry.register(migrationHandler(validator));
      });
    Validation.actingValidatorRegistry = validatorRegistry;
  }

  /**
   * @summary Returns the current ValidatorRegistry
   *
   * @return IValidatorRegistry, defaults to {@link ValidatorRegistry}
   */
  private static getRegistry() {
    if (!Validation.actingValidatorRegistry)
      Validation.actingValidatorRegistry = new ValidatorRegistry();
    return Validation.actingValidatorRegistry;
  }

  /**
   * @summary Retrieves a validator
   *
   * @param {string} validatorKey one of the {@link ValidationKeys}
   * @return {Validator | undefined} the registered Validator or undefined if there is nono matching the provided key
   */
  static get<T extends Validator>(validatorKey: string): T | undefined {
    return Validation.getRegistry().get(validatorKey);
  }

  /**
   * @summary Registers the provided validators onto the registry
   *
   * @param {T[] | ValidatorDefinition[]} validator
   */
  static register<T extends Validator>(
    ...validator: (ValidatorDefinition | T)[]
  ): void {
    return Validation.getRegistry().register(...validator);
  }

  /**
   * @summary Builds the key to store as Metadata under Reflections
   * @description concatenates {@link ValidationKeys#REFLECT} with the provided key
   *
   * @param {string} key
   */
  static key(key: string) {
    return ValidationKeys.REFLECT + key;
  }

  /**
   * @summary Returns all registered validation keys
   */
  static keys() {
    return this.getRegistry().getKeys();
  }

  /**
   * @description Registers a validation decorator factory for a validation key
   * @summary Stores the decorator factory in the shared `Metadata`
   * `DecoratorCategories.DECORATORS` category under the key's
   * `ValidationKeys.REFLECT` path. Existing registrations for the same key are
   * preserved.
   * @param {string} key - The validation key the decorator writes metadata for
   * @param {function(...any): PropertyDecorator} decorator - The decorator factory to register
   * @return {void} Returns nothing
   * @function registerDecorator
   * @memberOf module:decorator-validation
   */
  static registerDecorator(
    key: string,
    decorator: (...args: any[]) => PropertyDecorator
  ) {
    const path = Metadata.key(ValidationKeys.REFLECT, key);
    if (Metadata.decorators(DecoratorCategories.DECORATORS, path)) return;
    Metadata.registerDecorator(DecoratorCategories.DECORATORS, path, decorator);
  }

  /**
   * @description Resolves a validation decorator factory from its validation key
   * @summary Reads the decorator registered in the shared `Metadata`
   * `DecoratorCategories.DECORATORS` category under the key's
   * `ValidationKeys.REFLECT` path.
   * @param {string} key - The validation key whose decorator is requested
   * @return {function(...any): PropertyDecorator} The registered decorator factory
   * @throws {Error} If no decorator is registered under the key
   * @function decoratorFromKey
   * @memberOf module:decorator-validation
   */
  static decoratorFromKey(key: string) {
    try {
      const decorator = Metadata.decorators(
        DecoratorCategories.DECORATORS,
        Metadata.key(ValidationKeys.REFLECT, key)
      );
      if (decorator) return decorator;
      throw new Error("not found");
    } catch (e: unknown) {
      throw new Error(`No decorator registered under ${key}: ${e}`, { cause: e });
    }
  }
}
