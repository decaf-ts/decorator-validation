/**
 * @module decorator-validation/model/validation/nested
 * @description Nested-model validation helpers and temporary validation-context management.
 */
import { ModelErrorDefinition } from "../ModelErrorDefinition";
import type { Model } from "../Model";
import { ValidationKeys } from "../../validation/Validators/constants";
import { ModelRegistryManager } from "../ModelRegistry";
import { ASYNC_META_KEY, VALIDATION_PARENT_KEY } from "../../constants";
import { ConditionalAsync } from "../../types";

type MetadataHost = Record<PropertyKey, unknown>;

/**
 * Safely sets temporary metadata on an object
 */
function setTemporaryContext(
  target: object,
  key: symbol | string,
  value: unknown
): void {
  if (!Object.hasOwnProperty.call(target, key))
    (target as MetadataHost)[key] = value;
}

/**
 * Safely removes temporary metadata from an object
 */
function cleanupTemporaryContext(target: object, key: symbol | string): void {
  if (Object.hasOwnProperty.call(target, key))
    delete (target as MetadataHost)[key];
}

/**
 * Executes validation with temporary context and returns the validation result
 *
 * @param nestedModel - The instance to validate
 * @param parentModel - Reference to a parent object for nested validation
 * @param isAsync - Whether to perform async validation
 * @returns Validation result from hasErrors()
 */
export function getNestedValidationErrors<
  M extends Model,
  Async extends boolean = false,
>(
  nestedModel: M,
  parentModel?: M,
  isAsync?: Async,
  ...propsToIgnore: string[]
): ConditionalAsync<Async, ModelErrorDefinition | undefined> {
  // Set temporary context for nested models
  if (parentModel) {
    setTemporaryContext(nestedModel, VALIDATION_PARENT_KEY, parentModel);
  }
  setTemporaryContext(nestedModel, ASYNC_META_KEY, !!isAsync);

  const errs = nestedModel.hasErrors(...propsToIgnore) as any;
  cleanupTemporaryContext(nestedModel, VALIDATION_PARENT_KEY);
  cleanupTemporaryContext(nestedModel, ASYNC_META_KEY);
  return errs as any;
}

/**
 * @description Validates a nested model property against its allowed model types
 * @summary Resolves each allowed type through the model registry and validates the child model
 * instance when it matches, returning type errors when no allowed type matches.
 * @param {string} prop - The parent property name
 * @param {any} childValue - The nested value to validate
 * @param {M} parentModel - The parent model instance
 * @param {string[]} allowedTypes - Registered model type names accepted for the property
 * @param {boolean} async - Whether to perform async validation
 * @param {...string} propsToIgnore - Nested properties to ignore
 * @return {string | ModelErrorDefinition | undefined | Promise} Validation errors, if any
 * @function validateChildValue
 * @memberOf module:decorator-validation
 */
export function validateChildValue<M extends Model>(
  prop: string,
  childValue: any,
  parentModel: M,
  allowedTypes: string[],
  async: boolean,
  ...propsToIgnore: string[]
):
  | string
  | undefined
  | ModelErrorDefinition
  | Promise<string | undefined | ModelErrorDefinition> {
  let err:
    | ModelErrorDefinition
    | string
    | undefined
    | Promise<string | undefined | ModelErrorDefinition> = undefined;
  let atLeastOneMatched = false;
  for (const allowedType of allowedTypes) {
    const Constr = ModelRegistryManager.getRegistry().get(allowedType) as any;
    if (!Constr) {
      err = new ModelErrorDefinition({
        [prop]: {
          [ValidationKeys.TYPE]: `Unable to verify type consistency, missing model registry for ${allowedType}`,
        },
      });
    }

    if (childValue instanceof Constr) {
      atLeastOneMatched = true;
      err = getNestedValidationErrors(
        childValue,
        parentModel,
        async,
        ...propsToIgnore
      );
      break;
    }
  }

  if (atLeastOneMatched) return err;

  return (
    err ||
    new ModelErrorDefinition({
      [prop]: {
        [ValidationKeys.TYPE]: `Value must be an instance of one of the expected types: ${allowedTypes.join(", ")}`,
      },
    })
  );
}

/**
 * @description Retrieves nested properties to ignore for child validation
 * @param parentProp - The property of the parent model
 * @param propsToIgnore - Properties to ignore from the parent model
 * @returns An array of properties to ignore for the child model
 */
export function getChildNestedPropsToIgnore(
  parentProp: string,
  ...propsToIgnore: string[]
) {
  return propsToIgnore?.map((propToIgnore) => {
    if (
      typeof propToIgnore === "string" &&
      propToIgnore?.startsWith(`${parentProp}.`)
    )
      propToIgnore = propToIgnore.replace(`${parentProp}.`, "");
    return propToIgnore;
  });
}
