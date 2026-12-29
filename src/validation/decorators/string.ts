/**
 * @module decorator-validation/validation/decorators/string
 * @description String validation decorator factories (`@minlength`, `@maxlength`, `@pattern`, `@email`, `@url`, `@password`).
 */
import { Decoration } from "@decaf-ts/decoration";
import {
  MaxLengthValidatorOptions,
  MinLengthValidatorOptions,
  PatternValidatorOptions,
} from "../types";
import {
  DEFAULT_ERROR_MESSAGES,
  DEFAULT_PATTERNS,
  ValidationKeys,
} from "../Validators/constants";
import { innerValidationDecorator } from "./base";

/**
 * @summary Defines a minimum length for the property
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#MIN_LENGTH}
 *
 * @param {string} value
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#MIN_LENGTH}
 *
 * @function minlength
 * @category Property Decorators
 */
export function minlength(
  value: number,
  message: string = DEFAULT_ERROR_MESSAGES.MIN_LENGTH
) {
  const key = ValidationKeys.MIN_LENGTH;
  const meta: MinLengthValidatorOptions = {
    [ValidationKeys.MIN_LENGTH]: value,
    message: message,
    description: `defines the min length of the attribute as ${value} (applies to strings or lists)`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [minlength, key, meta],
    })
    .apply();
}

/**
 * @summary Defines a maximum length for the property
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#MAX_LENGTH}
 *
 * @param {string} value
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#MAX_LENGTH}
 *
 * @function maxlength
 * @category Property Decorators
 */
export function maxlength(
  value: number,
  message: string = DEFAULT_ERROR_MESSAGES.MAX_LENGTH
) {
  const key = ValidationKeys.MAX_LENGTH;
  const meta: MaxLengthValidatorOptions = {
    [ValidationKeys.MAX_LENGTH]: value,
    message: message,
    description: `defines the max length of the attribute as ${value} (applies to strings or lists)`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [maxlength, key, meta],
    })
    .apply();
}

/**
 * @summary Defines a RegExp pattern the property must respect
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#PATTERN}
 *
 * @param {string} value
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#PATTERN}
 *
 * @function pattern
 * @category Property Decorators
 */
export function pattern(
  value: RegExp | string,
  message: string = DEFAULT_ERROR_MESSAGES.PATTERN
) {
  const key = ValidationKeys.PATTERN;
  const meta: PatternValidatorOptions = {
    [ValidationKeys.PATTERN]:
      typeof value === "string" ? value : value.toString(),
    message: message,
    description: `assigns the ${value === "string" ? value : value.toString()} pattern to the attribute`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [pattern, key, meta],
    })
    .apply();
}

/**
 * @summary Defines the property as an email
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#EMAIL}
 *
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#EMAIL}
 *
 * @function email
 * @category Property Decorators
 */
export function email(message: string = DEFAULT_ERROR_MESSAGES.EMAIL) {
  const key = ValidationKeys.EMAIL;
  const meta: PatternValidatorOptions = {
    [ValidationKeys.PATTERN]: DEFAULT_PATTERNS.EMAIL.toString(),
    message: message,
    description: "marks the attribute as an email",
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [email, key, meta],
    })
    .apply();
}

/**
 * @summary Defines the property as an URL
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#URL}
 *
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#URL}
 *
 * @function url
 * @category Property Decorators
 */
export function url(message: string = DEFAULT_ERROR_MESSAGES.URL) {
  const key = ValidationKeys.URL;
  const meta: PatternValidatorOptions = {
    [ValidationKeys.PATTERN]: DEFAULT_PATTERNS.URL.toString(),
    message: message,
    description: "marks the attribute as an url",
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [url, key, meta],
    })
    .apply();
}

/**
 * @summary Password Handler Decorator
 * @description Validators to validate a decorated property must use key {@link ValidationKeys#PASSWORD}
 *
 * @param {RegExp} [pattern] defaults to {@link DEFAULT_PATTERNS#CHAR8_ONE_OF_EACH}
 * @param {string} [message] the error message. Defaults to {@link DEFAULT_ERROR_MESSAGES#PASSWORD}
 *
 * @function password
 *
 * @category Property Decorators
 */
export function password(
  pattern: RegExp = DEFAULT_PATTERNS.PASSWORD.CHAR8_ONE_OF_EACH,
  message: string = DEFAULT_ERROR_MESSAGES.PASSWORD
) {
  const key = ValidationKeys.PASSWORD;
  const meta: PatternValidatorOptions = {
    [ValidationKeys.PATTERN]: pattern.toString(),
    message: message,
    description: `attribute as a password`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [password, key, meta],
    })
    .apply();
}
