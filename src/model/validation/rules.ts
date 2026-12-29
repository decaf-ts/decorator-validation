/**
 * @module decorator-validation/model/validation/rules
 * @description Rule and decorator execution for model validation, including compiled rule handling.
 */
import type { Model } from "../Model";
import { Validation } from "../../validation/Validation";
import { ValidationKeys } from "../../validation/Validators/constants";
import {
  TypeValidatorOptions,
  ValidatorOptions,
} from "../../validation";
import { PathProxyEngine } from "../../utils/PathProxy";
import { ModelKeys } from "../../utils/constants";
import { ConditionalAsync } from "../../types";
import { toConditionalPromise } from "../utils";
import { Metadata } from "@decaf-ts/decoration";
import { compileRules, CompiledRule } from "./plan";
import {
  getChildNestedPropsToIgnore,
  validateChildValue,
} from "./nested";

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    !!value &&
    (typeof value === "object" || typeof value === "function") &&
    typeof (value as PromiseLike<unknown>).then === "function"
  );
}

/**
 * @description Validates a property value against compiled validation rules
 * @summary Runs each rule through its registered validator, resolves nested/list rules, and
 * aggregates errors keyed by validation key. Supports synchronous and asynchronous rule sets.
 * @param {M} model - The model instance being validated
 * @param {string} prop - The property name
 * @param {any} value - The property value
 * @param {CompiledRule[]} rules - The compiled rules to apply
 * @param {Async} [async] - Whether to include asynchronous rules
 * @param {...string} propsToIgnore - Properties to ignore in nested validation
 * @return {Record<string, any> | undefined | Promise} Errors keyed by validation key
 * @function validateRules
 * @memberOf module:decorator-validation
 */
export function validateRules<M extends Model, Async extends boolean = false>(
  model: M,
  prop: string,
  value: any,
  rules: CompiledRule[],
  async?: Async,
  ...propsToIgnore: string[]
): ConditionalAsync<Async, Record<string, any> | undefined> {
  let context: ReturnType<typeof PathProxyEngine.create> | undefined;
  const getContext = () => {
    if (!context)
      context = PathProxyEngine.create(model, {
        ignoreUndefined: true,
        ignoreNull: true,
      });
    return context;
  };
  const outcomes: Array<{
    name: string;
    value?: unknown;
    promise?: Promise<unknown>;
  }> = [];
  for (const rule of rules) {
    if (!async && rule.async) continue;
    const validator = Validation.get(rule.key);
    if (!validator) {
      throw new Error(`Missing validator for ${rule.key}`);
    }
    let validationErrors: any;
    if (value === null && rule.key !== ValidationKeys.REQUIRED) {
      validationErrors = undefined;
    } else {
      const maybeErrors = validator.hasErrors(
        value,
        rule.options,
        getContext()
      );
      validationErrors =
        async && (rule.async || isThenable(maybeErrors))
          ? Promise.resolve(maybeErrors)
          : maybeErrors;
    }
    if (rule.key === ValidationKeys.LIST && (!validationErrors || async)) {
      const values = value instanceof Set ? [...value] : value;
      if (values && values.length > 0) {
        const list = rule.list!;
        let nestedPropsToIgnore: string[] | undefined;
        const errs = values.map((childValue: any) => {
          if (["string", "number", "bigint"].includes(typeof childValue)) {
            return undefined;
          }
          if (Metadata.isModel(childValue)) {
            nestedPropsToIgnore ??= getChildNestedPropsToIgnore(
              prop,
              ...propsToIgnore
            );
            return validateChildValue(
              prop,
              childValue,
              model,
              list.typesFlat,
              !!async,
              ...nestedPropsToIgnore
            );
          }
          return list.allowedTypes.includes(typeof childValue)
            ? undefined
            : "Value has no validatable type";
        });
        if (async) {
          validationErrors = Promise.all(errs).then((result) => {
            const allEmpty = result.every((r) => !r);
            return allEmpty ? undefined : result;
          });
        } else {
          const allEmpty = errs.every((r: string | undefined) => !r);
          validationErrors = errs.length > 0 && !allEmpty ? errs : undefined;
        }
      }
    }
    const name = rule.key === ModelKeys.TYPE ? ValidationKeys.TYPE : rule.key;
    if (async) {
      if (isThenable(validationErrors)) {
        outcomes.push({ name, promise: Promise.resolve(validationErrors) });
      } else if (validationErrors !== undefined) {
        outcomes.push({ name, value: validationErrors });
      }
    } else if (validationErrors) {
      outcomes.push({ name, value: validationErrors });
    }
  }
  if (!async) {
    if (outcomes.length === 0) return undefined as any;
    const result: Record<string, any> = {};
    for (const outcome of outcomes) result[outcome.name] = outcome.value;
    return result as any;
  }
  const pending = outcomes.filter((outcome) => outcome.promise);
  const assemble = (): Record<string, any> | undefined => {
    const result: Record<string, any> = {};
    for (const outcome of outcomes) {
      if (outcome.value !== undefined) result[outcome.name] = outcome.value;
    }
    return Object.keys(result).length > 0 ? result : undefined;
  };
  if (pending.length === 0) return Promise.resolve(assemble()) as any;
  return Promise.all(pending.map((outcome) => outcome.promise)).then(
    (resolved) => {
      for (let i = 0; i < pending.length; i++) {
        pending[i].value = resolved[i];
        delete pending[i].promise;
      }
      return assemble();
    }
  ) as any;
}

/**
 * @description Validates a value against a single decorator metadata entry
 * @param {M} model - The model instance being validated
 * @param {any} value - The value to validate
 * @param {any} decorator - Decorator metadata carrying a validation key
 * @param {Async} [async] - Whether to run asynchronous validators
 * @return {string | undefined | Promise} Error message, if any
 * @function validateDecorator
 * @memberOf module:decorator-validation
 */
export function validateDecorator<
  M extends Model,
  Async extends boolean = false,
>(
  model: M,
  value: any,
  decorator: any,
  async?: Async
): ConditionalAsync<Async, string | undefined> {
  const validator = Validation.get(decorator.key);
  if (!validator) {
    throw new Error(`Missing validator for ${decorator.key}`);
  }
  // skip async decorators if validateDecorators is called synchronously (async = false)
  if (!async && decorator.async) return undefined as any;
  // `null` means "no value", like `undefined`: only @required judges it (and
  // rejects it). Every other rule — type, length, format, … — applies to
  // values, so a cleared optional property is valid.
  if (value === null && decorator.key !== ValidationKeys.REQUIRED)
    return toConditionalPromise(undefined, async);
  const decoratorProps =
    decorator.key === ModelKeys.TYPE ? [decorator] : decorator || {};
  const context = PathProxyEngine.create(model, {
    ignoreUndefined: true,
    ignoreNull: true,
  });
  const validatorOptions: ValidatorOptions | TypeValidatorOptions =
    decorator.key === ModelKeys.TYPE
      ? ((decoratorProps as any)[0] as TypeValidatorOptions)
      : (decoratorProps as ValidatorOptions);
  const maybeAsyncErrors = validator.hasErrors(
    value,
    validatorOptions,
    context
  );
  return toConditionalPromise(maybeAsyncErrors, async);
}

/**
 * @description
 * Executes validation logic for a set of decorators applied to a model's property, handling both
 * synchronous and asynchronous validations, including support for nested validations and lists.
 *
 * @summary
 * Iterates over an array of decorator metadata objects and applies each validation rule to the
 * provided value. For list decorators (`ValidationKeys.LIST`), it performs element-wise validation,
 * supporting nested model validation and type checks. If the `async` flag is set, asynchronous
 * validation is supported using `Promise.all`. The result is a record mapping validation keys to
 * error messages, or `undefined` if no errors are found.
 *
 * @template M - A type parameter extending `Model`, representing the model type being validated.
 * @template Async - A boolean indicating whether validation should be performed asynchronously.
 *
 * @param {M} model - The model instance that the validation is associated with.
 * @param {string} prop - The model field name
 * @param {any} value - The value to be validated against the provided decorators.
 * @param {DecoratorMetadataAsync} decorators - An object of metadata representing validation decorators.
 * @param {Async} [async] - Optional flag indicating whether validation should be performed asynchronously.
 *
 * @return {ConditionalAsync<Async, Record<string, string>> | undefined}
 * Returns either a record of validation errors (keyed by the decorator key) or `undefined` if no errors are found.
 * If `async` is true, the return value is a Promise resolving to the same structure.
 *
 * @function validateDecorators
 */
export function validateDecorators<
  M extends Model,
  Async extends boolean = false,
>(
  model: M,
  prop: string,
  value: any,
  decorators: any,
  async?: Async,
  ...propsToIgnore: string[]
): ConditionalAsync<Async, Record<string, string> | undefined> {
  const rules = compileRules(decorators);
  return validateRules(
    model,
    prop,
    value,
    rules,
    async,
    ...propsToIgnore
  ) as ConditionalAsync<Async, Record<string, string> | undefined>;
}
