import { ModelErrorDefinition } from "../ModelErrorDefinition";
import { ModelKeys } from "../../utils/constants";
import type { Model } from "../Model";
import { ValidationKeys } from "../../validation/Validators/constants";
import { ModelErrors } from "../../validation";
import { Constructor, Metadata } from "@decaf-ts/decoration";
import { ModelRegistryManager } from "../ModelRegistry";
import { ConditionalAsync } from "../../types";
import { getValidationPlan } from "./plan";
import {
  getChildNestedPropsToIgnore,
  getNestedValidationErrors,
} from "./nested";
import { validateRules } from "./rules";

/**
 * @module decorator-validation/model/validation/validate
 * @description Model-level validation entry point.
 */

/**
 * @description Validates a model instance
 * @summary Executes the compiled validation plan for the model, validates each property,
 * handles list and nested-model checks, and returns the collected validation errors.
 * @param {M} model - The model instance to validate
 * @param {Async} async - Whether to perform asynchronous validation
 * @param {...string} propsToIgnore - Property names to skip
 * @return {ModelErrorDefinition | undefined | Promise} Validation errors, if any
 * @function validate
 * @memberOf module:decorator-validation
 */
export function validate<
  M extends Model<boolean>,
  Async extends boolean = false,
>(
  model: M,
  async: Async,
  ...propsToIgnore: string[]
): ConditionalAsync<Async, ModelErrorDefinition | undefined> {
  const plan = getValidationPlan(model.constructor as Constructor);
  const registry = ModelRegistryManager.getRegistry();

  const result: Record<string, any> = {};
  const nestedErrors: Record<string, any> = {};

  for (const property of plan.properties) {
    const prop = property.prop;
    if (propsToIgnore && propsToIgnore.includes(prop)) continue;
    const propKey = prop;
    const propValue = property.getter(model);

    if (property.isListType) {
      if (!property.hasListRule) {
        result[propKey] = {
          [ValidationKeys.TYPE]: `Array or Set property '${propKey}' requires a @list decorator`,
        };
        continue;
      }

      if (
        propValue &&
        !(Array.isArray(propValue) || propValue instanceof Set)
      ) {
        result[propKey] = {
          [ValidationKeys.TYPE]: `Property '${String(prop)}' must be either an Array or a Set`,
        };
        continue;
      }
    }

    const propErrors: Record<string, any> =
      validateRules(
        model,
        propKey,
        propValue,
        property.rules,
        async,
        ...propsToIgnore
      ) || {};

    const isConstr = Metadata.isModel(propValue)
      ? true
      : property.metadataTypeName &&
          registry.get(property.metadataTypeName)
        ? property.metadataTypeName
        : undefined;
    const hasPropValue = propValue !== null && propValue !== undefined;
    if (isConstr && hasPropValue) {
      const Constr = property.designTypeKeys
        .map((key) => registry.get(key))
        .find((d) => !!d) as any;

      if (!Constr || !(propValue instanceof Constr)) {
        if (!property.designTypeNames.includes(typeof propValue)) {
          propErrors[ValidationKeys.TYPE] = !Constr
            ? `Unable to verify type consistency, missing model registry for ${property.designTypesText} on prop ${propKey}`
            : `Value must be an instance of ${Constr.name}`;
          delete propErrors[ModelKeys.TYPE];
        }
      } else {
        const nestedPropsToIgnore = getChildNestedPropsToIgnore(
          propKey,
          ...propsToIgnore
        );
        nestedErrors[propKey] = getNestedValidationErrors(
          propValue,
          model,
          async,
          ...nestedPropsToIgnore
        );
      }
    }

    if (Object.keys(propErrors).length > 0 || async)
      result[propKey] = propErrors;

    if (!async) {
      Object.entries(nestedErrors[propKey] || {}).forEach(([key, error]) => {
        if (error !== undefined) {
          result[`${propKey}.${key}`] = error;
        }
      });
    }
  }

  // Synchronous return
  if (!async) {
    return (
      Object.keys(result).length > 0
        ? new ModelErrorDefinition(result)
        : undefined
    ) as any;
  }

  const merged: Record<string, unknown> = result;

  const keys = Object.keys(merged);
  const promises = Object.values(merged);
  return Promise.allSettled(promises).then(async (results) => {
    const result: ModelErrors = {};

    for (const [parentProp, nestedErrPromise] of Object.entries(nestedErrors)) {
      const nestedPropDecErrors = (await nestedErrPromise) as Record<
        string,
        any
      >;

      if (nestedPropDecErrors)
        Object.entries(nestedPropDecErrors).forEach(
          ([nestedProp, nestedPropDecError]) => {
            if (nestedPropDecError !== undefined) {
              const nestedKey = [parentProp, nestedProp].join(".");
              result[nestedKey] = nestedPropDecError;
            }
          }
        );
    }

    for (let i = 0; i < results.length; i++) {
      const key = keys[i];
      const res = results[i];

      if (res.status === "fulfilled" && res.value !== undefined) {
        (result as any)[key] = res.value;
      } else if (res.status === "rejected") {
        (result as any)[key] =
          res.reason instanceof Error
            ? res.reason.message
            : String(res.reason || "Validation failed");
      }
    }

    return Object.keys(result).length > 0
      ? new ModelErrorDefinition(result)
      : undefined;
  }) as any;
}
