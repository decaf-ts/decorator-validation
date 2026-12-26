import { Constructor, Metadata } from "@decaf-ts/decoration";
import { Model } from "./model/Model";
import type { ExtendedMetadata, designTypeReturn } from "./overrides/types";
import type { ValidationMetadata } from "./validation/types";
import {
  DEFAULT_ERROR_MESSAGES,
  ValidationKeys,
} from "./validation/Validators/constants";
import { ReservedModels } from "./model/constants";
import { ModelRegistryManager } from "./model/ModelRegistry";

/**
 * @description Retrieves validation metadata for a model, property or validation key
 * @summary Reads reflected validation metadata for the given model and optional property/key. When a property has design types, a type-validation entry is synthesized and merged into the returned metadata. Returns `undefined` when no metadata exists.
 * @template M The model type extending Model.
 * @template P The property key type of the model.
 * @template K The validation key type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string} [property] - Optional property whose validation metadata is requested.
 * @param {string} [key] - Optional validation key to select from the property metadata.
 * @returns The matching validation metadata, or `undefined` when none is available.
 * @function validationFor
 * @memberOf module:decorator-validation
 */
export function validationFor<
  M extends Model,
  P extends keyof M = keyof M,
  K extends string = string,
>(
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
  if (!property) {
    const meta = Metadata.get(model) as ExtendedMetadata<M> | undefined;
    if (!meta) return undefined;
    return meta.validation as K extends string
      ? ValidationMetadata
      : P extends keyof M
        ? Record<string, ValidationMetadata>
        : Record<keyof M, Record<string, ValidationMetadata>>;
  }
  const existing = Metadata.get(
    model,
    `${ValidationKeys.REFLECT}.${String(property)}`
  ) as Record<string, ValidationMetadata> | undefined;
  if (!existing && !Metadata.properties(model)) return undefined;
  let validationsForProp = existing;
  const { designTypes } = getPropDesignTypes(model, property);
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
}

/**
 * @description Resolves the display name of a model constructor
 * @summary Returns the name of the constructor registered in metadata when available, otherwise the constructor's own `name`.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to resolve.
 * @returns {string} The resolved model name.
 * @function modelName
 * @memberOf module:decorator-validation
 */
export function modelName<M>(model: Constructor<M>): string {
  const constr = Metadata.constr(model);
  return constr ? (constr as any).name : (model as any).name;
}

/**
 * @description Lists the validatable properties of a model
 * @summary Combines decorated attributes with keys carrying validation metadata, deduplicates them and filters out the supplied property names.
 * @template M The model type extending Model.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {...string} propsToIgnore - Property names to exclude from the result.
 * @returns {string[]} The deduplicated validatable property names.
 * @function validatableProperties
 * @memberOf module:decorator-validation
 */
export function validatableProperties<M extends Model>(
  model: Constructor<M>,
  ...propsToIgnore: string[]
): string[] {
  const metavalidation = validationFor(model);
  const keys: string[] = metavalidation ? Object.keys(metavalidation) : [];
  const props = [...new Set([...getAttributes(model), ...keys])];
  return props.filter((k) => !propsToIgnore || !propsToIgnore?.includes(k));
}

/**
 * @description Resolves the allowed types for a model property
 * @summary Reads the type validation metadata when present and returns its iterable `customTypes`, otherwise falls back to the reflected design type. Throws when the property has no design type metadata.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string} [prop] - The property whose allowed types are requested.
 * @returns {any[]} The accepted types for the property.
 * @function allowedTypes
 * @memberOf module:decorator-validation
 */
export function allowedTypes<M>(
  model: Constructor<M>,
  prop?: keyof M
): any[] {
  const designType = Metadata.type(model, prop as any);
  if (!designType)
    throw new Error(`No metadata found for property ${String(prop)}`);
  const validation: any = validationFor(
    model as Constructor<any>,
    prop as any
  );
  return validation &&
    validation[ValidationKeys.TYPE] &&
    typeof validation[ValidationKeys.TYPE]?.customTypes[Symbol.iterator] ===
      "function"
    ? [...validation[ValidationKeys.TYPE].customTypes]
    : [designType];
}

/**
 * @description Resolves reflected design types for a model property
 * @summary Combines reflected property design type metadata with any `@type()` validation metadata, unwrapping decorated descriptors into a list of constructor types.
 * @template M The model type.
 * @param {Constructor<M>} model - The model constructor to inspect.
 * @param {string} prop - The property whose design types are requested.
 * @returns {designTypeReturn} The resolved design types and primary design type, or an empty object when none exist.
 * @function getPropDesignTypes
 * @memberOf module:decorator-validation
 */
export function getPropDesignTypes<M>(
  model: Constructor<M>,
  prop: keyof M
): designTypeReturn {
  const designTypeMeta = Metadata.type(model, prop as any);
  const validation = Metadata.get(
    model,
    `${ValidationKeys.REFLECT}.${String(prop)}`
  ) as Record<string, any> | undefined;
  if (!designTypeMeta && (!validation || !validation[ValidationKeys.TYPE]))
    return {} as designTypeReturn;
  const propTypes: any[] | undefined =
    validation && validation[ValidationKeys.TYPE]
      ? [validation[ValidationKeys.TYPE].customTypes]
      : [designTypeMeta];
  if (!propTypes?.length) return {} as designTypeReturn;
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
}

/**
 * @description Checks whether a value is a model instance or model constructor
 * @summary Returns `true` for Model instances or values whose metadata constructor resolves to a named model; never throws.
 * @param {Record<string, any>} target - The value or constructor to test.
 * @returns {boolean} `true` when the target represents a model.
 * @function isModel
 * @memberOf module:decorator-validation
 */
export function isModel(target: Record<string, any>): boolean {
  try {
    if (target instanceof Model) return true;
    const constr = Metadata.constr(target as any);
    if (!constr || constr === target) return false;
    return !!modelName(constr as any);
  } catch (e: unknown) {
    return false;
  }
}

/**
 * @description Checks whether a model property holds a model
 * @summary Returns `true` when the property value is a model instance, otherwise looks up the property's reflected type metadata in the model registry and returns the registered model name when found.
 * @template M The model type extending Model.
 * @param {M} target - The model instance owning the property.
 * @param {string} attribute - The property name to inspect.
 * @returns {boolean | string | undefined} `true` for a model instance, the registered model name for a model-typed property, or `undefined` when unknown.
 * @function isPropertyModel
 * @memberOf module:decorator-validation
 */
export function isPropertyModel<M extends Model>(
  target: M,
  attribute: string
): boolean | string | undefined {
  const propIsModel = isModel((target as Record<string, any>)[attribute]);
  if (propIsModel) return true;
  const metadata = Metadata.type(
    target.constructor as Constructor<M>,
    attribute as string
  );
  if (!metadata) return undefined;
  return ModelRegistryManager.getRegistry().get(metadata.name)
    ? metadata.name
    : undefined;
}

/**
 * @description Lists decorated attributes of a model including inherited ones
 * @summary Walks the constructor chain and collects decorated property names while preserving declaration order and de-duplicating inherited properties.
 * @param {Constructor<V> | V} model - The model constructor or instance to inspect.
 * @returns {string[]} The decorated attribute names.
 * @function getAttributes
 * @memberOf module:decorator-validation
 */
export function getAttributes<V extends Model>(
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
}
