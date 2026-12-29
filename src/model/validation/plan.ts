/**
 * @module decorator-validation/model/validation/plan
 * @description Compiled validation plan cache and metadata compilation helpers.
 */
import { Constructor, Metadata } from "@decaf-ts/decoration";
import { ValidationKeys } from "../../validation/Validators/constants";

/**
 * @description Compiled list-element rule
 * @typedef {Object} CompiledListRule
 * @property {string[]} types - declared element type descriptors
 * @property {string[]} typesFlat - flattened element type descriptors
 * @property {string[]} allowedTypes - lowercase allowed type names
 * @memberOf module:decorator-validation
 */
export type CompiledListRule = {
  types: string[];
  typesFlat: string[];
  allowedTypes: string[];
};

/**
 * @description Compiled validation rule for a property
 * @typedef {Object} CompiledRule
 * @property {string} key - validator metadata key
 * @property {boolean} async - whether the rule is asynchronous
 * @property {Record<string, any>} options - validator options
 * @property {CompiledListRule} [list] - compiled list rule when the key is `list`
 * @memberOf module:decorator-validation
 */
export type CompiledRule = {
  key: string;
  async: boolean;
  options: Record<string, any>;
  list?: CompiledListRule;
};

/**
 * @description Compiled validation metadata for a single property
 * @typedef {Object} CompiledProperty
 * @memberOf module:decorator-validation
 */
export type CompiledProperty = {
  prop: string;
  designTypes: Constructor[];
  designTypeNames: string[];
  designTypeKeys: any[];
  designTypesText: string;
  metadataTypeName?: string;
  isListType: boolean;
  hasListRule: boolean;
  rules: CompiledRule[];
  getter: (model: any) => any;
};

/**
 * @description Cached validation plan for a model constructor
 * @typedef {Object} CompiledValidationPlan
 * @property {number} revision - metadata revision the plan was compiled at
 * @property {CompiledProperty[]} properties - compiled property descriptors
 * @memberOf module:decorator-validation
 */
export type CompiledValidationPlan = {
  revision: number;
  properties: CompiledProperty[];
};

type MetadataRevisionHost = { readonly revision: number };

const validationPlans = new WeakMap<
  Constructor,
  Map<number, CompiledValidationPlan>
>();

type ConstructorIdentityEntry = {
  ctor: Constructor;
  name: string;
  parent: unknown;
};

const validationPlanIdentities = new WeakMap<
  Constructor,
  ConstructorIdentityEntry[]
>();

function metadataRevision(): number {
  return (Metadata as unknown as MetadataRevisionHost).revision;
}

function buildConstructorIdentity(
  ctor: Constructor
): ConstructorIdentityEntry[] {
  const identity: ConstructorIdentityEntry[] = [];
  let current: any = ctor;
  for (let steps = 0; steps < 256; steps++) {
    if (
      typeof current !== "function" ||
      current === Function ||
      current === Function.prototype
    )
      break;
    const canonical: any = Metadata.constr(current as Constructor) || current;
    if (canonical !== current) {
      current = canonical;
      continue;
    }
    const parent = Object.getPrototypeOf(canonical);
    identity.push({ ctor: canonical, name: canonical.name, parent });
    if (
      !parent ||
      parent === Function ||
      parent === Function.prototype ||
      parent === Object ||
      parent === Object.prototype
    )
      break;
    current = parent;
  }
  return identity;
}

function matchesConstructorIdentity(
  stored: ConstructorIdentityEntry[],
  ctor: Constructor
): boolean {
  let index = 0;
  let current: any = ctor;
  const maxSteps = stored.length * 2 + 4;
  for (let steps = 0; steps < maxSteps; steps++) {
    if (
      typeof current !== "function" ||
      current === Function ||
      current === Function.prototype
    )
      return index === stored.length;
    const canonical: any = Metadata.constr(current as Constructor) || current;
    if (canonical !== current) {
      current = canonical;
      continue;
    }
    const parent = Object.getPrototypeOf(canonical);
    const entry = stored[index++];
    if (
      !entry ||
      entry.ctor !== canonical ||
      entry.name !== canonical.name ||
      entry.parent !== parent
    )
      return false;
    if (
      !parent ||
      parent === Function ||
      parent === Function.prototype ||
      parent === Object ||
      parent === Object.prototype
    )
      return index === stored.length;
    current = parent;
  }
  return false;
}

function compileListRule(options: Record<string, any>): CompiledListRule {
  const raw = options.class || options.clazz || options.customTypes;
  const types = (Array.isArray(raw) ? raw : [raw]).map((e: any) => {
    e = typeof e === "function" && !e.name ? e() : e;
    return (e as any).name ? (e as any).name : e;
  }) as string[];
  return {
    types,
    typesFlat: types.flat(),
    allowedTypes: [types].flat().map((t) => String(t).toLowerCase()),
  };
}

/**
 * @description Compiles raw decorator metadata into validation rules
 * @param {Record<string, any>} [decorators] - Metadata map keyed by validation key
 * @return {CompiledRule[]} The compiled rules
 * @function compileRules
 * @memberOf module:decorator-validation
 */
export function compileRules(
  decorators: Record<string, any> | undefined
): CompiledRule[] {
  const rules: CompiledRule[] = [];
  if (!decorators) return rules;
  for (const key in decorators) {
    const meta = decorators[key];
    const options = { ...(meta || {}), key };
    const rule: CompiledRule = {
      key,
      async: !!options.async,
      options,
    };
    if (key === ValidationKeys.LIST) rule.list = compileListRule(options);
    rules.push(rule);
  }
  return rules;
}

function compileFromMetadataApis(
  ctor: Constructor,
  revision: number
): CompiledValidationPlan {
  const properties: CompiledProperty[] = [];
  const decoratedProperties = Metadata.validatableProperties(ctor as any);
  for (const prop of decoratedProperties) {
    const propKey = String(prop);
    const decorators = (Metadata.validationFor(ctor as any, prop as any) || {}) as Record<
      string,
      any
    >;
    const { designTypes } = (Metadata.getPropDesignTypes as any)(
      ctor,
      prop
    ) as { designTypes?: Constructor[] };
    if (!designTypes) continue;
    const rules = compileRules(decorators);
    const designTypeNames = designTypes.map((d: any) => {
      if (typeof d === "function")
        return d.name ? d.name.toLowerCase() : d()?.name.toLowerCase();
      return d.toLowerCase();
    }) as string[];
    const metadataType = Metadata.type(ctor as any, prop as any) as any;
    properties.push({
      prop: propKey,
      designTypes: designTypes as Constructor[],
      designTypeNames,
      designTypeKeys: (designTypes as any[]).map((d: any) => d.name || d),
      designTypesText: designTypes.toString(),
      metadataTypeName: metadataType?.name,
      isListType: designTypes.some((t: any) =>
        [Array.name, Set.name].includes(t.name)
      ),
      hasListRule: Object.keys(decorators).includes(ValidationKeys.LIST),
      rules,
      getter: (model: any) => model[propKey],
    });
  }
  return { revision, properties };
}

/**
 * @description Returns the cached compiled validation plan for a model constructor
 * @summary Compiles the plan from current metadata when the cache is missing, stale for the
 * current metadata revision, or invalidated by constructor identity changes.
 * @param {Constructor} ctor - The model constructor
 * @return {CompiledValidationPlan} The compiled validation plan
 * @function getValidationPlan
 * @memberOf module:decorator-validation
 */
export function getValidationPlan(ctor: Constructor): CompiledValidationPlan {
  const revision = metadataRevision();
  const byRevision = validationPlans.get(ctor);
  const hit = byRevision?.get(revision);
  const storedIdentity = validationPlanIdentities.get(ctor);
  if (
    hit &&
    storedIdentity &&
    matchesConstructorIdentity(storedIdentity, ctor)
  )
    return hit;
  const plan = compileFromMetadataApis(ctor, revision);
  if (metadataRevision() === revision) {
    if (byRevision) {
      byRevision.clear();
      byRevision.set(revision, plan);
    } else {
      validationPlans.set(ctor, new Map([[revision, plan]]));
    }
    validationPlanIdentities.set(ctor, buildConstructorIdentity(ctor));
  }
  return plan;
}
