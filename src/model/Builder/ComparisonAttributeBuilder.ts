/**
 * @module decorator-validation/model/Builder/ComparisonAttributeBuilder
 * @description Comparison validator methods for attribute builders.
 */
import {
  ComparisonValidatorOptions,
} from "../../validation/types";
import { ValidationKeys } from "../../validation/Validators/constants";
import { diff, eq, gt, gte, lt, lte } from "../../validation/decorators";
import { BuildableModel, resolveComparison } from "./helpers";
import { ValueAttributeBuilder } from "./ValueAttributeBuilder";

/**
 * @description Fluent comparison validator builder
 * @summary Adds property-comparison validators (`equals`/`eq`, `different`/`diff`,
 * `lessThan`/`lt`, `lessThanOrEqual`/`lte`, `greaterThan`/`gt`, `greaterThanOrEqual`/`gte`)
 * to the value attribute builder.
 * @class ComparisonAttributeBuilder
 * @memberOf module:decorator-validation
 */
export class ComparisonAttributeBuilder<
  M extends BuildableModel,
  N extends keyof M,
  T,
> extends ValueAttributeBuilder<M, N, T> {
  equals(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    const { target, options: resolvedOptions } = resolveComparison(
      propertyOrMeta,
      ValidationKeys.EQUALS,
      options
    );
    return this.decorate(eq(target, resolvedOptions));
  }

  eq(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    return this.equals(propertyOrMeta, options);
  }

  different(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    const { target, options: resolvedOptions } = resolveComparison(
      propertyOrMeta,
      ValidationKeys.DIFF,
      options
    );
    return this.decorate(diff(target, resolvedOptions));
  }

  diff(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    return this.different(propertyOrMeta, options);
  }

  lessThan(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    const { target, options: resolvedOptions } = resolveComparison(
      propertyOrMeta,
      ValidationKeys.LESS_THAN,
      options
    );
    return this.decorate(lt(target, resolvedOptions));
  }

  lt(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    return this.lessThan(propertyOrMeta, options);
  }

  lessThanOrEqual(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    const { target, options: resolvedOptions } = resolveComparison(
      propertyOrMeta,
      ValidationKeys.LESS_THAN_OR_EQUAL,
      options
    );
    return this.decorate(lte(target, resolvedOptions));
  }

  lte(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    return this.lessThanOrEqual(propertyOrMeta, options);
  }

  greaterThan(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    const { target, options: resolvedOptions } = resolveComparison(
      propertyOrMeta,
      ValidationKeys.GREATER_THAN,
      options
    );
    return this.decorate(gt(target, resolvedOptions));
  }

  gt(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    return this.greaterThan(propertyOrMeta, options);
  }

  greaterThanOrEqual(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    const { target, options: resolvedOptions } = resolveComparison(
      propertyOrMeta,
      ValidationKeys.GREATER_THAN_OR_EQUAL,
      options
    );
    return this.decorate(gte(target, resolvedOptions));
  }

  gte(
    propertyOrMeta: string | Record<string, any>,
    options?: Omit<ComparisonValidatorOptions, "async" | "description">
  ) {
    return this.greaterThanOrEqual(propertyOrMeta, options);
  }
}
