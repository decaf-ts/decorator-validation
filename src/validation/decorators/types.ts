/**
 * @module decorator-validation/validation/decorators/types
 * @description Type, date, list, set, and option validation decorator factories.
 */
import { Constructor, Decoration } from "@decaf-ts/decoration";
import { ModelConstructor } from "../../model/types";
import { parseDate } from "../../utils/dates";
import { sf } from "../../utils/strings";
import {
  DateValidatorOptions,
  EnumValidatorOptions,
  ListValidatorOptions,
  ValidatorOptions,
} from "../types";
import { DEFAULT_ERROR_MESSAGES, ValidationKeys } from "../Validators/constants";
import { innerValidationDecorator } from "./base";

/**
 * @description Runtime type accepted by `@type(...)`
 * @summary A constructor or the `BigInt` constructor, which is not represented as a
 * plain `Constructor` in some type environments.
 * @typedef {Function} TypeConstructor
 * @memberOf module:decorator-validation
 */
export type TypeConstructor = Constructor | BigIntConstructor;

/**
 * @description Metadata written by the `@type(...)` decorator
 * @summary Extends validator options with the accepted custom types. Each entry may
 * be a type constructor or a lazy `() => TypeConstructor` reference that is resolved
 * when validation runs.
 * @interface TypeMetadata
 * @property {Array | TypeConstructor | function(): TypeConstructor} customTypes - Accepted types, or a lazy reference to them
 * @memberOf module:decorator-validation
 */
export interface TypeMetadata extends ValidatorOptions {
  customTypes:
    | (TypeConstructor | (() => TypeConstructor))[]
    | TypeConstructor
    | (() => TypeConstructor);
}

/**
 * @summary Enforces type verification
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#TYPE}
 *
 * @param {Constructor[] | Constructor} types accepted types
 * @param {Constructor} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#TYPE}
 *
 * @function type
 * @category Property Decorators
 */
export function type(
  types:
    | (TypeConstructor | (() => TypeConstructor))[]
    | TypeConstructor
    | (() => TypeConstructor),
  message: string = DEFAULT_ERROR_MESSAGES.TYPE
) {
  const key = ValidationKeys.TYPE;
  const meta: TypeMetadata = {
    customTypes: types,
    message: message,
    description: "defines the accepted types for the attribute",
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [type, key, meta],
    })
    .apply();
}

/**
 * @description Metadata describing the options accepted by the date validation decorator.
 * @summary Metadata describing the options accepted by the date validation decorator.
 */
export type DateMetadata = DateValidatorOptions;

/**
 * @summary Date Handler Decorator
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#DATE}
 *
 * Will enforce serialization according to the selected format
 *
 * @param {string} format accepted format according to {@link formatDate}
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#DATE}
 *
 * @function date
 *
 * @category Property Decorators
 */
export function date(
  format: string = "dd-MM-yyyy HH:mm:ss:S",
  message: string = DEFAULT_ERROR_MESSAGES.DATE
) {
  const key = ValidationKeys.DATE;

  function innerDateDec(format: string, message: string) {
    const meta: DateMetadata = {
      [ValidationKeys.FORMAT]: format,
      message: message,
      description: `defines the attribute as a date with the format ${format}`,
      async: false,
    };

    return function dateDec(
      target: Record<string, any>,
      propertyKey?: any
    ): any {
      const values = new WeakMap<object, Date | null | undefined>();
      function getDate(this: object) {
        return values.get(this);
      }
      function setDate(
        this: object,
        newValue: string | Date | number | null | undefined
      ) {
        // Preserve null for update merges, and retain the old value on errors.
        if (newValue === null) {
          values.set(this, null);
          return;
        }
        try {
          values.set(this, parseDate(format, newValue));
        } catch (e: unknown) {
          console.error(
            sf(
              "Failed to parse date: {0}",
              e instanceof Error ? e.message : String(e)
            )
          );
        }
      }
      const instanceDescriptor: PropertyDescriptor = {
        enumerable: true,
        configurable: false,
        get: getDate,
        set: setDate,
      };
      Object.defineProperty(target, propertyKey, {
        configurable: true,
        set(this: any, newValue: string | Date | null) {
          const descriptor = Object.getOwnPropertyDescriptor(this, propertyKey);
          if (!descriptor || descriptor.configurable)
            Object.defineProperty(this, propertyKey, instanceDescriptor);
          this[propertyKey] = newValue;
        },
        get: getDate,
      });

      return innerValidationDecorator(date, key, meta)(target, propertyKey);
    };
  }

  return Decoration.for(key)
    .define({
      decorator: innerDateDec,
      args: [format, message],
    })
    .apply();
}

/**
 * @description Metadata describing list validation constraints and the expected collection type.
 * @summary Metadata describing list validation constraints and the expected collection type.
 */
export interface ListMetadata extends ListValidatorOptions {
  type: "Array" | "Set";
}

/**
 * @summary List Decorator
 * @description Also sets the {@link type} to the provided collection
 *
 * @param {ModelConstructor} clazz
 * @param {string} [collection] The collection being used. defaults to Array
 * @param {string} [message] defaults to {@link DEFAULT_ERROR_MESSAGES#LIST}
 *
 * @function list
 *
 * @category Property Decorators
 */
export function list(
  clazz:
    | Constructor
    | (() => Constructor)
    | (Constructor | (() => Constructor))[],
  collection: "Array" | "Set" = "Array",
  message: string = DEFAULT_ERROR_MESSAGES.LIST
) {
  const key = ValidationKeys.LIST;
  const meta: ListMetadata = {
    clazz: (Array.isArray(clazz) ? clazz : [clazz]) as (
      | Constructor
      | (() => Constructor)
    )[],
    type: collection,
    message: message,
    async: false,
    description: `defines the attribute as a ${collection} of ${(clazz as ModelConstructor<any>).name}`,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [list, key, meta],
    })
    .apply();
}

/**
 * @summary Set Decorator
 * @description Wrapper for {@link list} with the 'Set' Collection
 *
 * @param {ModelConstructor} clazz
 * @param {string} [message] defaults to {@link DEFAULT_ERROR_MESSAGES#LIST}
 *
 * @function set
 *
 * @category Property Decorators
 */
export function set(
  clazz: ModelConstructor<any>,
  message: string = DEFAULT_ERROR_MESSAGES.LIST
) {
  return list(clazz, "Set", message);
}

/**
 * @summary Defines a list or an object of accepted values for the property
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#ENUM}
 *
 * @param {any[] | Record<any, any>} value
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#ENUM}
 *
 * @function option
 * @category Property Decorators
 */
export function option(
  value: any[] | Record<any, any>,
  message: string = DEFAULT_ERROR_MESSAGES.ENUM
) {
  const key = ValidationKeys.ENUM;
  const meta: EnumValidatorOptions = {
    [ValidationKeys.ENUM]: value,
    message: message,
    description: `defines a list or an object of accepted values for the attribute`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [option, key, meta],
    })
    .apply();
}
