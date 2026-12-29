/**
 * @module decorator-validation/overrides/overrides
 * @description Import-time installation of the decorator-validation `Metadata` statics.
 * @summary Assigns the validation introspection helpers onto the shared `Metadata`
 * namespace when the package is imported. The root entry point imports this module and
 * the package declares these files in `sideEffects`. The earlier SAA-5410 explicit-install
 * facade (`installDecoratorValidation`/`uninstallDecoratorValidation`) was rejected and
 * reverted; these statics are part of the package contract.
 */
import "./Metadata";
import { Metadata, Constructor } from "@decaf-ts/decoration";
import { Model } from "../model/Model";
import { ExtendedMetadata } from "./types";
import { ValidationMetadata } from "../validation/types";
import {
  DEFAULT_ERROR_MESSAGES,
  ValidationKeys,
} from "../validation/Validators/constants";
import { ReservedModels } from "../model/constants";
import { ModelRegistryManager } from "../model/ModelRegistry";

/**
 * @description Retrieves validation metadata for a model or one of its properties
 * @summary Returns all validation metadata for the model when no property is
 * given, the property's validation record when a property is given, or a single
 * validation key entry when `key` is also given. For a property with a declared
 * design type (other than `Object`), a synthetic `type` validation entry is
 * included so design-type checks always apply. Reading the property subtree uses
 * targeted metadata lookups instead of cloning the whole model metadata.
 * @template M - The model type extending from Model
 * @template P - The property key type
 * @template K - The validation key type
 * @param {Constructor<M>} model - The constructor of the target model class
 * @param {string} [property] - The property name to retrieve validation for
 * @param {string} [key] - Optional validation key to read from the property record
 * @return {ValidationMetadata | Record<string, any> | undefined} The validation metadata, or `undefined` when none exists
 * @function validationFor
 * @memberOf module:decorator-validation
 */
(Metadata as any).validationFor = function <
  M extends Model,
  P extends keyof M = keyof M,
  K extends string = string,
>(
  this: Metadata,
  model: Constructor<M>,
  property?: keyof M,
  key?: string
):
  | (K extends string
      ? ValidationMetadata
      : P extends keyof M
        ? Record<string, ValidationMetadata>
        : Record<keyof M, Record<string, ValidationMetadata>>)
  | undefined {
  // Read only what is needed: `Metadata.get(model)` deep-clones the model's
  // whole metadata, and validation calls this once per property.
  if (!property) {
    const meta = Metadata.get(model) as ExtendedMetadata<M> | undefined;
    if (!meta) return undefined;
    return meta.validation as K extends string
      ? ValidationMetadata
      : P extends keyof M
        ? Record<string, ValidationMetadata>
        : Record<keyof M, Record<string, ValidationMetadata>>;
  }
  // Every property with a declared (design) type is type-checked by default, including
  // properties that only carry `@prop()` and therefore have no validation entry of their own.
  // `getPropDesignTypes` already prefers an explicit `@type(...)` and resolves lazy
  // `() => Model` references, so the stored entry always holds the RESOLVED accepted types
  // (consumers such as core's relation handlers read them back via `Metadata.allowedTypes`).
  const existing = Metadata.get(
    model,
    `${ValidationKeys.REFLECT}.${String(property)}`
  ) as Record<string, ValidationMetadata> | undefined;
  if (!existing && !Metadata.properties(model)) return undefined;
  let validationsForProp = existing;
  const { designTypes } = Metadata.getPropDesignTypes(model, property);
  // If the designtypes is object, we exclude it. It causes problems with pks.
  if (designTypes?.length && designTypes[0] !== ReservedModels.OBJECT) {
    const typeValidation = {
      customTypes: designTypes,
      message: DEFAULT_ERROR_MESSAGES.TYPE,
      description: "defines the accepted types for the attribute",
      async: false,
    } as unknown as ValidationMetadata;
    if (existing) existing[ValidationKeys.TYPE] = typeValidation;
    else validationsForProp = { [ValidationKeys.TYPE]: typeValidation };
  }

  if (!validationsForProp) return undefined;
  if (!key)
    return validationsForProp as unknown as K extends string
      ? ValidationMetadata
      : P extends keyof M
        ? Record<string, ValidationMetadata>
        : Record<keyof M, Record<string, ValidationMetadata>>;
  return validationsForProp[key] as unknown as K extends string
    ? ValidationMetadata
    : P extends keyof M
      ? Record<string, ValidationMetadata>
      : Record<keyof M, Record<string, ValidationMetadata>>;
}.bind(Metadata);

/**
 * @description Resolves the stored constructor name for a model
 * @summary Reads the constructor recorded through `Metadata.constr` and returns
 * its `name`, falling back to the passed constructor's `name`.
 * @template M - The model type extending from Model
 * @param {Constructor<M>} model - The constructor of the target model class
 * @return {string} The model constructor name
 * @function modelName
 * @memberOf module:decorator-validation
 */
(Metadata as any).modelName = function <M extends Model>(
  model: Constructor<M>
): Constructor<M> | undefined {
  const constr = Metadata.constr(model);
  return constr ? (constr as any).name : (model as any).name;
}.bind(Metadata);

/**
 * @description Lists the validatable properties of a model
 * @summary Returns the deduplicated union of the model's attributes and the
 * properties carrying validation metadata, minus any ignored property names.
 * @template M - The model type extending from Model
 * @param {Constructor<M>} model - The constructor of the target model class
 * @param {...string} propsToIgnore - Property names to exclude
 * @return {string[]} The validatable property names
 * @function validatableProperties
 * @memberOf module:decorator-validation
 */
(Metadata as any).validatableProperties = function <M extends Model>(
  model: Constructor<M>,
  ...propsToIgnore: string[]
) {
  const metavalidation = Metadata.validationFor(model);
  const keys: string[] = metavalidation ? Object.keys(metavalidation) : [];

  const props = [...new Set([...Model.getAttributes(model), ...keys])];
  return props.filter((k) => !propsToIgnore || !propsToIgnore?.includes(k));
}.bind(Metadata);

/**
 * @description Resolves the allowed types for a model property
 * @summary Prefers the `@type(...)` custom types stored in validation metadata
 * and falls back to the emitted design type. Iterable custom type lists are
 * expanded; otherwise the design type is returned as a single-element array.
 * @template M - The model type extending from Model
 * @param {Constructor<M>} model - The constructor of the target model class
 * @param {string} [prop] - The property whose accepted types are queried
 * @return {any[]} The allowed types
 * @throws {Error} When no design type metadata exists for the property
 * @function allowedTypes
 * @memberOf module:decorator-validation
 */
(Metadata as any).allowedTypes = function <M extends Model>(
  model: Constructor<M>,
  prop?: keyof M
) {
  const designType = Metadata.type(model, prop as any);
  if (!designType)
    throw new Error(`No metadata found for property ${String(prop)}`);

  const validation: any = Metadata.validationFor(model as Constructor, prop);
  // TODO: CHeck why some are not iterable
  return validation &&
    validation[ValidationKeys.TYPE] &&
    typeof validation[ValidationKeys.TYPE]?.customTypes[Symbol.iterator] ===
      "function"
    ? [...validation[ValidationKeys.TYPE].customTypes]
    : [designType];
}.bind(Metadata);

/**
 * @description Resolves a property's design types
 * @summary Prefers `@type(...)` custom types from the property validation
 * subtree over the emitted design type, unwraps metadata descriptors, and
 * invokes lazy `() => Model` references to return resolved constructors.
 * @template M - The model type extending from Model
 * @param {Constructor<M>} model - The constructor of the target model class
 * @param {string} prop - The property whose design types are resolved
 * @return {Object} The resolved types, or `{}` when the property has no type metadata
 * @function getPropDesignTypes
 * @memberOf module:decorator-validation
 */
(Metadata as any).getPropDesignTypes = function <M extends Model>(
  model: Constructor<M>,
  prop: keyof M
) {
  const designTypeMeta = Metadata.type(model, prop as any);
  // Only the property's validation subtree (not a clone of all metadata).
  const validation = Metadata.get(
    model,
    `${ValidationKeys.REFLECT}.${String(prop)}`
  ) as Record<string, any> | undefined;

  if (!designTypeMeta && (!validation || !validation[ValidationKeys.TYPE]))
    return {};

  const propTypes: any[] | undefined =
    validation && validation[ValidationKeys.TYPE]
      ? [validation[ValidationKeys.TYPE].customTypes]
      : [designTypeMeta];

  if (!propTypes?.length) return {};

  const designTypeDec = propTypes[0];
  const designType =
    designTypeDec.class ||
    designTypeDec.clazz ||
    designTypeDec.customTypes ||
    designTypeDec;

  const designTypes = (
    Array.isArray(designType) ? designType : [designType]
  ).map((e: any) =>
    typeof e === "function" && !e.name ? e() : e
  ) as Constructor[];

  return { designTypes, designType };
}.bind(Metadata);

/**
 * @description Checks whether a value is a model
 * @summary Returns `true` for `Model` instances or for values whose resolved
 * constructor carries model name metadata. Metadata lookup failures return
 * `false`.
 * @param {Record<string, any>} target - The value to inspect
 * @return {boolean} `true` when the value is a model instance or model-tagged
 * @function isModel
 * @memberOf module:decorator-validation
 */
(Metadata as any).isModel = function isModel(
  target: Record<string, any>
): boolean {
  try {
    if (target instanceof Model) return true;
    const constr = Metadata.constr(target as any);
    if (!constr || constr === target) return false;
    return !!Metadata.modelName(constr as any);
    //
    // // return target instanceof Model || !!Metadata.modelName(target as any);
    // const modelName = Metadata.modelName(target as any);
    // return target instanceof Model || !!Model.get(modelName);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e: any) {
    return false;
  }
}.bind(Metadata);

/**
 * @description Checks whether a model property is itself a model or a model type
 * @summary Returns `true` when the property value is a model instance, the
 * registered model name when the property's type metadata names a registered
 * model, or `undefined` otherwise.
 * @template M - The model type extending from Model
 * @param {M} target - The model instance whose property is inspected
 * @param {string} attribute - The property name to check
 * @return {boolean | string | undefined} `true`, a registered model name, or `undefined`
 * @function isPropertyModel
 * @memberOf module:decorator-validation
 */
(Metadata as any).isPropertyModel = function isPropertyModel<M extends Model>(
  target: M,
  attribute: string
): boolean | string | undefined {
  const isModel = Metadata.isModel((target as Record<string, any>)[attribute]);
  if (isModel) return true;
  const metadata = Metadata.type(
    target.constructor as Constructor<M>,
    attribute as string
  );
  if (!metadata) return undefined;
  return ModelRegistryManager.getRegistry().get(metadata.name)
    ? metadata.name
    : undefined;
}.bind(Metadata);

/**
 * @description Collects all attribute names of a model class or instance
 * @summary Traverses the model constructor chain from base to derived and
 * returns each decorated property name once, deduplicated with a Set.
 * @template V - The model type extending from Model
 * @param {Constructor<V> | V} model - The model class or instance
 * @return {string[]} The attribute names
 * @function getAttributes
 * @memberOf module:decorator-validation
 */
(Metadata as any).getAttributes = function getAttributes<V extends Model>(
  model: Constructor<V> | V
): string[] {
  const constructor =
    model instanceof Model ? (model.constructor as Constructor) : model;
  const seen = new Set<string>();

  const collect = (current?: Constructor): string[] => {
    if (!current) return [];

    const resolved = Metadata.constr(current);
    const parent = Object.getPrototypeOf(resolved) as Constructor | undefined;
    const attributes = collect(parent);
    const props = Metadata.properties(current) ?? [];

    for (const prop of props) {
      if (!seen.has(prop)) {
        seen.add(prop);
        attributes.push(prop);
      }
    }

    return attributes;
  };

  return collect(constructor);
}.bind(Metadata);
