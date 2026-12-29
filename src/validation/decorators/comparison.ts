/**
 * @module decorator-validation/validation/decorators/comparison
 * @description Property-comparison validation decorator factories (`@eq`, `@diff`, `@lt`, `@lte`, `@gt`, `@gte`).
 */
import {
  ComparisonValidatorOptions,
  DiffValidatorOptions,
  EqualsValidatorOptions,
  GreaterThanOrEqualValidatorOptions,
  GreaterThanValidatorOptions,
  LessThanOrEqualValidatorOptions,
  LessThanValidatorOptions,
  ValidationMetadata,
} from "../types";
import { DEFAULT_ERROR_MESSAGES, ValidationKeys } from "../Validators/constants";
import { innerValidationDecorator } from "./base";

/**
 * @summary Declares that the decorated property must be equal to another specified property.
 * @description Applies the {@link ValidationKeys.EQUALS} validator to ensure the decorated value matches the value of the given property.
 *
 * @param {string} propertyToCompare - The name of the property to compare equality against.
 * @param {ComparisonValidatorOptions} options - Options for the validator.
 * @param {string} [options.label] - The label text displayed in the error message.
 * @param {string} [options.message=DEFAULT_ERROR_MESSAGES.EQUALS] - Custom error message to be returned if validation fails.
 *
 * @returns {PropertyDecorator} A property decorator used to register the equality validation metadata.
 *
 * @function eq
 * @category Property Decorators
 */
export function eq(
  propertyToCompare: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const equalsOptions: EqualsValidatorOptions = {
    label: options?.label || propertyToCompare,
    message: options?.message || DEFAULT_ERROR_MESSAGES.EQUALS,
    [ValidationKeys.EQUALS]: propertyToCompare,
    description: `defines attribute as equal to ${propertyToCompare}`,
  };

  return innerValidationDecorator(eq, ValidationKeys.EQUALS, {
    ...equalsOptions,
    async: false,
  } as ValidationMetadata);
}

/**
 * @summary Declares that the decorated property must be different from another specified property.
 * @description Applies the {@link ValidationKeys.DIFF} validator to ensure the decorated value is different from the value of the given property.
 *
 * @param {string} propertyToCompare - The name of the property to compare difference against.
 * @param {ComparisonValidatorOptions} options - Options for the validator.
 * @param {string} [options.label] - The label text displayed in the error message.
 * @param {string} [options.message=DEFAULT_ERROR_MESSAGES.DIFF] - Custom error message to be returned if validation fails.
 *
 * @returns {PropertyDecorator} A property decorator used to register the difference validation metadata.
 *
 * @function diff
 * @category Property Decorators
 */
export function diff(
  propertyToCompare: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const diffOptions: DiffValidatorOptions = {
    label: options?.label || propertyToCompare,
    message: options?.message || DEFAULT_ERROR_MESSAGES.DIFF,
    [ValidationKeys.DIFF]: propertyToCompare,
    description: `defines attribute as different to ${propertyToCompare}`,
  };

  return innerValidationDecorator(diff, ValidationKeys.DIFF, {
    ...diffOptions,
    async: false,
  } as ValidationMetadata);
}

/**
 * @summary Declares that the decorated property must be less than another specified property.
 * @description Applies the {@link ValidationKeys.LESS_THAN} validator to ensure the decorated value is less than the value of the given property.
 *
 * @param {string} propertyToCompare - The name of the property to compare against.
 * @param {ComparisonValidatorOptions} options - Options for the validator.
 * @param {string} [options.label] - The label text displayed in the error message.
 * @param {string} [options.message=DEFAULT_ERROR_MESSAGES.LESS_THAN] - Custom error message to be returned if validation fails.
 *
 * @returns {PropertyDecorator} A property decorator used to register the less than validation metadata.
 *
 * @function lt
 * @category Property Decorators
 */
export function lt(
  propertyToCompare: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const ltOptions: LessThanValidatorOptions = {
    label: options?.label || propertyToCompare,
    message: options?.message || DEFAULT_ERROR_MESSAGES.LESS_THAN,
    [ValidationKeys.LESS_THAN]: propertyToCompare,
    description: `defines attribute as less than to ${propertyToCompare}`,
  };

  return innerValidationDecorator(lt, ValidationKeys.LESS_THAN, {
    ...ltOptions,
    async: false,
  } as ValidationMetadata);
}

/**
 * @summary Declares that the decorated property must be equal or less than another specified property.
 * @description Applies the {@link ValidationKeys.LESS_THAN_OR_EQUAL} validator to ensure the decorated value is equal or less than the value of the given property.
 *
 * @param {string} propertyToCompare - The name of the property to compare against.
 * @param {ComparisonValidatorOptions} options - Options for the validator.
 * @param {string} [options.label] - The label text displayed in the error message.
 * @param {string} [options.message=DEFAULT_ERROR_MESSAGES.LESS_THAN_OR_EQUAL] - Custom error message to be returned if validation fails.
 *
 * @returns {PropertyDecorator} A property decorator used to register the less than or equal validation metadata.
 *
 * @function lte
 * @category Property Decorators
 */
export function lte(
  propertyToCompare: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const lteOptions: LessThanOrEqualValidatorOptions = {
    label: options?.label || propertyToCompare,
    message: options?.message || DEFAULT_ERROR_MESSAGES.LESS_THAN_OR_EQUAL,
    [ValidationKeys.LESS_THAN_OR_EQUAL]: propertyToCompare,
    description: `defines attribute as less or equal to ${propertyToCompare}`,
  };

  return innerValidationDecorator(lte, ValidationKeys.LESS_THAN_OR_EQUAL, {
    ...lteOptions,
    async: false,
  } as ValidationMetadata);
}

/**
 * @summary Declares that the decorated property must be greater than another specified property.
 * @description Applies the {@link ValidationKeys.GREATER_THAN} validator to ensure the decorated value is greater than the value of the given property.
 *
 * @param {string} propertyToCompare - The name of the property to compare against.
 * @param {ComparisonValidatorOptions} options - Options for the validator.
 * @param {string} [options.label] - The label text displayed in the error message.
 * @param {string} [options.message=DEFAULT_ERROR_MESSAGES.GREATER_THAN] - Custom error message to be returned if validation fails.
 *
 * @returns {PropertyDecorator} A property decorator used to register the greater than validation metadata.
 *
 * @function gt
 * @category Property Decorators
 */
export function gt(
  propertyToCompare: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const gtOptions: GreaterThanValidatorOptions = {
    label: options?.label || propertyToCompare,
    message: options?.message || DEFAULT_ERROR_MESSAGES.GREATER_THAN,
    [ValidationKeys.GREATER_THAN]: propertyToCompare,
    description: `defines attribute as greater than ${propertyToCompare}`,
  };

  return innerValidationDecorator(gt, ValidationKeys.GREATER_THAN, {
    ...gtOptions,
    async: false,
  } as ValidationMetadata);
}

/**
 * @summary Declares that the decorated property must be equal or greater than another specified property.
 * @description Applies the {@link ValidationKeys.GREATER_THAN_OR_EQUAL} validator to ensure the decorated value is equal or greater than the value of the given property.
 *
 * @param {string} propertyToCompare - The name of the property to compare against.
 * @param {ComparisonValidatorOptions} options - Options for the validator.
 * @param {string} [options.label] - The label text displayed in the error message.
 * @param {string} [options.message=DEFAULT_ERROR_MESSAGES.GREATER_THAN_OR_EQUAL] - Custom error message to be returned if validation fails.
 *
 * @returns {PropertyDecorator} A property decorator used to register the greater than or equal validation metadata.
 *
 * @function gte
 * @category Property Decorators
 */
export function gte(
  propertyToCompare: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const gteOptions: GreaterThanOrEqualValidatorOptions = {
    label: options?.label || propertyToCompare,
    message: options?.message || DEFAULT_ERROR_MESSAGES.GREATER_THAN_OR_EQUAL,
    [ValidationKeys.GREATER_THAN_OR_EQUAL]: propertyToCompare,
    description: `defines attribute as greater or equal to ${propertyToCompare}`,
  };

  return innerValidationDecorator(gte, ValidationKeys.GREATER_THAN_OR_EQUAL, {
    ...gteOptions,
    async: false,
  } as ValidationMetadata);
}
