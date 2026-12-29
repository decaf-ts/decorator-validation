/**
 * @module decorator-validation/validation/decorators/required
 * @description `@required` validation decorator factory.
 */
import { Decoration } from "@decaf-ts/decoration";
import { ValidatorOptions } from "../types";
import { DEFAULT_ERROR_MESSAGES, ValidationKeys } from "../Validators/constants";
import { innerValidationDecorator } from "./base";

/**
 * @description Property decorator that marks a field as required
 * @summary Marks the property as required, causing validation to fail if the property is undefined, null, or empty.
 * Validators to validate a decorated property must use key {@link ValidationKeys#REQUIRED}.
 * This decorator is commonly used as the first validation step for important fields.
 *
 * @param {string} [message] - The error message to display when validation fails. Defaults to {@link DEFAULT_ERROR_MESSAGES#REQUIRED}
 * @return {PropertyDecorator} A decorator function that can be applied to class properties
 *
 * @function required
 * @category Property Decorators
 *
 * @example
 * ```typescript
 * class User {
 *   @required()
 *   username: string;
 *
 *   @required("Email address is mandatory")
 *   email: string;
 * }
 * ```
 */
export function required(message: string = DEFAULT_ERROR_MESSAGES.REQUIRED) {
  const key = ValidationKeys.REQUIRED;
  const meta: ValidatorOptions = {
    message: message,
    description: `defines the attribute as required`,
    async: false,
  };
  return Decoration.for(key)
    .define({
      decorator: innerValidationDecorator,
      args: [required, key, meta],
    })
    .apply();
}
