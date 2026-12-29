/**
 * @module decorator-validation/model/Builder/helpers
 * @description Internal helpers for the dynamic model builder.
 */
import { Model } from "../Model";
import { ComparisonValidatorOptions } from "../../validation/types";

/**
 * @description Model type accepted by the dynamic builder
 * @typedef {Model} BuildableModel
 * @memberOf module:decorator-validation
 */
export type BuildableModel = Model & Record<PropertyKey, any>;

/**
 * @description Narrows a value to a metadata payload object
 * @summary Rejects primitives, arrays, `Date` and `RegExp` instances so option payloads and
 * other object arguments are handled separately in builder methods.
 * @param {unknown} value - The value to inspect
 * @return {boolean} `true` when the value is a plain metadata object
 * @function isMetadataPayload
 * @memberOf module:decorator-validation
 */
export function isMetadataPayload(
  value: unknown
): value is Record<string, any> {
  if (!value) return false;
  if (value instanceof Date) return false;
  if (value instanceof RegExp) return false;
  if (Array.isArray(value)) return false;
  return typeof value === "object";
}

/**
 * @description Returns the value as a metadata payload when it is one
 * @param {unknown} value - The value to inspect
 * @return {Record<string, any> | undefined} The metadata payload or `undefined`
 * @function asMeta
 * @memberOf module:decorator-validation
 */
export function asMeta(value: unknown): Record<string, any> | undefined {
  return isMetadataPayload(value) ? value : undefined;
}

/**
 * @description Resolves a validator message from metadata or a fallback
 * @param {Record<string, any>} [meta] - Optional metadata payload carrying `message`
 * @param {string} [fallback] - Fallback message
 * @return {string | undefined} The resolved message
 * @function resolveMessage
 * @memberOf module:decorator-validation
 */
export function resolveMessage(meta?: Record<string, any>, fallback?: string) {
  return meta?.message ?? fallback;
}

/**
 * @description Converts a string pattern (including `/source/flags` form) to a `RegExp`
 * @param {string | RegExp} [pattern] - The pattern source
 * @return {RegExp | undefined} The compiled regular expression, or `undefined`
 * @function patternFromString
 * @memberOf module:decorator-validation
 */
export function patternFromString(
  pattern?: string | RegExp
): RegExp | undefined {
  if (!pattern) return undefined;
  if (pattern instanceof RegExp) return pattern;
  const match = pattern.match(/^\/(.+)\/([gimsuy]*)$/);
  if (match) return new RegExp(match[1], match[2]);
  return new RegExp(pattern);
}

/**
 * @description Resolves comparison target/options from a property name or metadata payload
 * @param {string | Record<string, any>} propertyOrMeta - The compared property name or metadata
 * @param {string} key - The metadata key holding the target property
 * @param {Omit<ComparisonValidatorOptions, "async" | "description">} [options] - Validator options
 * @return {object} The resolved target property and options
 * @function resolveComparison
 * @memberOf module:decorator-validation
 */
export function resolveComparison(
  propertyOrMeta: string | Record<string, any>,
  key: string,
  options?: Omit<ComparisonValidatorOptions, "async" | "description">
) {
  const meta = asMeta(propertyOrMeta);
  if (meta) {
    return {
      target: meta[key],
      options: {
        label: meta.label,
        message: meta.message,
      } as Omit<ComparisonValidatorOptions, "async" | "description">,
    };
  }
  return { target: propertyOrMeta as string, options };
}
