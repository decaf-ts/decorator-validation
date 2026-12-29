/**
 * @module decorator-validation/validation/decorators/range
 * @description Numeric/date range validation decorator factories (`@min`, `@max`, `@step`).
 */
import { Decoration } from "@decaf-ts/decoration";
import {
  MaxValidatorOptions,
  MinValidatorOptions,
  StepValidatorOptions,
} from "../types";
import { DEFAULT_ERROR_MESSAGES, ValidationKeys } from "../Validators/constants";
import { innerValidationDecorator } from "./base";

/**
 * @description Property decorator that enforces a minimum value constraint
 * @summary Defines a minimum value for the property, causing validation to fail if the property value is less than the specified minimum.
 * Validators to validate a decorated property must use key {@link ValidationKeys#MIN}.
 * This decorator works with numeric values and dates.
 *
 * @param {number | Date | string} value - The minimum value allowed. For dates, can be a Date object or a string that can be converted to a date
 * @param {string} [message] - The error message to display when validation fails. Defaults to {@link DEFAULT_ERROR_MESSAGES#MIN}
 * @return {PropertyDecorator} A decorator function that can be applied to class properties
 *
 * @function min
 * @category Property Decorators
 *
 * @example
 * ```typescript
 * class Product {
 *   @min(0)
 *   price: number;
 *
 *   @min(new Date(2023, 0, 1), "Date must be after January 1, 2023")
 *   releaseDate: Date;
 * }
 * ```
 */
export function min(
  value: number | Date | string,
  message: string = DEFAULT_ERROR_MESSAGES.MIN
) {
  const key = ValidationKeys.MIN;
  const meta: MinValidatorOptions = {
    [ValidationKeys.MIN]: value,
    message: message,
    description: `defines the max value of the attribute as ${value} (applies to numbers or Dates)`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [min, key, meta],
    })
    .apply();
}

/**
 * @summary Defines a maximum value for the property
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#MAX}
 *
 * @param {number | Date} value
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#MAX}
 *
 * @function max
 * @category Property Decorators
 */
export function max(
  value: number | Date | string,
  message: string = DEFAULT_ERROR_MESSAGES.MAX
) {
  const key = ValidationKeys.MAX;
  const meta: MaxValidatorOptions = {
    [ValidationKeys.MAX]: value,
    message: message,
    description: `defines the max value of the attribute as ${value} (applies to numbers or Dates)`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [max, key, meta],
    })
    .apply();
}

/**
 * @summary Defines a step value for the property
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#STEP}
 *
 * @param {number} value
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#STEP}
 *
 * @function step
 * @category Property Decorators
 */
export function step(
  value: number,
  message: string = DEFAULT_ERROR_MESSAGES.STEP
) {
  const key = ValidationKeys.STEP;
  const meta: StepValidatorOptions = {
    [ValidationKeys.STEP]: value,
    message: message,
    description: `defines the step of the attribute as ${value}`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [step, key, meta],
    })
    .apply();
}
