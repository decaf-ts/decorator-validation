import { Model } from "../model/Model";
import "@decaf-ts/decoration";
import { Constructor } from "@decaf-ts/decoration";
import { designTypeReturn, ExtendedMetadata } from "./types";
import { ValidationMetadata } from "../validation/types";

declare module "@decaf-ts/decoration" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  export namespace Metadata {
    /**
     * @description Retrieves validation metadata for a specific property of a model
     * @summary Fetches validation rules and constraints that were applied to a property
     * via decorators. The optional key parameter allows drilling down to specific
     * validation types (e.g., 'required', 'min', 'max').
     *
     * @template M - The model type extending from Model
     * @param {Constructor<M>} model - The constructor of the target model class
     * @param {string} property - The property name to retrieve validation for
     * @param {string} [key] - Optional specific validation key to retrieve (e.g., 'required', 'pattern')
     * @return {any} The validation metadata object or value at the specified key
     *
     * @example
     * class User extends Model {
     *   @required()
     *   @maxlength(100)
     *   name!: string;
     * }
     *
     * // Get all validation metadata for 'name'
     * const validations = Metadata.validationFor(User, 'name');
     *
     * // Get specific validation metadata
     * const required = Metadata.validationFor(User, 'name', 'required');
     */
    function validationFor<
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
      | undefined;

    /**
     * @description Retrieves all validatable properties for a model
     * @summary Returns the union of the model's attributes and the properties
     * that carry validation metadata, excluding any names passed in
     * `propsToIgnore`. Installed at import time by
     * `src/overrides/overrides.ts`.
     * @template M - The model type extending from Model
     * @param {Constructor<M>} model - The constructor of the target model class
     * @param {...string} propsToIgnore - Property names to exclude from the result
     * @return {string[]} The validatable property names
     * @example
     * const properties = Metadata.validatableProperties(User, "internalFlag");
     */
    function validatableProperties<M extends Model>(
      model: Constructor<M>,
      ...propsToIgnore: string[]
    ): string[];

    /**
     * @description Retrieves extended metadata for a model or a specific key within it
     * @summary When called with a constructor only, returns the entire metadata object
     * associated with the model, including validation rules, property types, relationships,
     * and other decorator-applied metadata. This override extends the base Metadata.get
     * method with type-safe support for ExtendedMetadata.
     *
     * @template M - The model type
     * @template META - The extended metadata type, defaults to ExtendedMetadata<M>
     * @param {Constructor<M>} model - The target constructor used to locate the metadata record
     * @param {string} prop - Optional property of the model.
     * @return {META|undefined} The complete metadata object for the model, or undefined if no metadata exists
     *
     * @example
     * class Article extends Model {
     *   @pk()
     *   @type(Number)
     *   id!: number;
     *
     *   @required()
     *   @maxLength(200)
     *   title!: string;
     *
     *   @oneToMany(() => Comment, { update: true, delete: true }, true)
     *   comments!: Comment[];
     * }
     *
     * // Get all metadata for the Article model
     * const metadata = Metadata.get<Article>(Article);
     * // metadata contains:
     * // - property definitions
     * // - validation rules
     * // - relationship mappings
     * // - primary key information
     * // - column mappings
     *
     * @remarks
     * The @ts-expect-error directive is used because this declaration intentionally
     * overrides the signature from the base module to provide enhanced type information
     * specific to the decorator-validation system.
     */
    // @ts-expect-error override magic
    function get<M, META extends ExtendedMetadata<M> = ExtendedMetadata<M>>(
      model: Constructor<M>,
      prop?: keyof M
    ): META | undefined;

    /**
     * @description Retrieves the constructor name for a model
     * @summary Resolves the model's stored constructor name through
     * `Metadata.constr`, falling back to the constructor's `name` property.
     * Installed at import time by `src/overrides/overrides.ts`.
     *
     * @template M - The model type extending from Model
     * @param {Constructor<M>} model - The constructor of the target model class
     * @return {string} The model constructor name
     *
     * @example
     * const name = Metadata.modelName(User); // "User"
     */
    function modelName<M>(model: Constructor<M>): string;

    /**
     * @description Retrieves all allowed types for a model or a property
     * @summary Reads the property's validation `@type(...)` custom types when
     * present, otherwise returns the property's emitted design type. Installed
     * at import time by `src/overrides/overrides.ts`.
     *
     * @template M - The model type extending from Model
     * @param {Constructor<M>} model - The constructor of the target model class
     * @param {string} [property] - The property whose accepted types are queried
     * @return {any[]} An array of the allowed types
     * @throws {Error} When no design type metadata exists for the property
     *
     * @example
     * const types = Metadata.allowedTypes(User, "email");
     */
    function allowedTypes<M>(model: Constructor<M>, property?: keyof M): any[];

    /**
     * @description Resolves the design types of a model property
     * @summary Prefers explicit `@type(...)` custom types stored in validation
     * metadata over the emitted design type, normalizes metadata wrappers, and
     * resolves lazy `() => Model` references into constructors. Installed at
     * import time by `src/overrides/overrides.ts`.
     *
     * @template M - The model type extending from Model
     * @param {Constructor<M>} model - The constructor of the target model class
     * @param {string} property - The property whose design types are resolved
     * @return {designTypeReturn} The resolved `{ designTypes, designType }` pair, or `{}` when no type metadata exists
     *
     * @example
     * const { designTypes, designType } = Metadata.getPropDesignTypes(User, "name");
     */
    function getPropDesignTypes<M>(
      model: Constructor<M>,
      property: keyof M
    ): designTypeReturn;

    /**
     * @description Checks whether a value is a model
     * @summary Returns `true` for `Model` instances and for objects whose
     * constructor carries model name metadata. Metadata errors are treated as
     * `false`. Installed at import time by `src/overrides/overrides.ts`.
     *
     * @param {Record<string, any>} target - The value to inspect
     * @return {boolean} `true` when the value is a model instance or has model metadata
     * @example
     * const isUserModel = Metadata.isModel(user);
     */
    function isModel(target: Record<string, any>): boolean;

    /**
     * @description Checks whether a property of a model is itself a model or has a model type
     * @summary Returns `true` when the property value is already a model
     * instance, the registered model name when the property's `@type(...)` names
     * a registered model, or `undefined` otherwise. Installed at import time by
     * `src/overrides/overrides.ts`.
     *
     * @template M - The model type extending from Model
     * @param {M} target - The model instance whose property is inspected
     * @param {string} attribute - The property name to check
     * @return {boolean | string | undefined} `true` for a model value, the registered model name, or `undefined`
     * @example
     * const addressType = Metadata.isPropertyModel(user, "address");
     */
    function isPropertyModel<M extends Model>(
      target: M,
      attribute: string
    ): boolean | string | undefined;

    /**
     * @description Retrieves all attribute names from a model class or instance
     * @summary Walks the model's prototype chain and collects decorated property
     * names without duplicates, including inherited attributes. Installed at
     * import time by `src/overrides/overrides.ts`.
     *
     * @template V - The model type extending from Model
     * @param {Constructor<V> | V} model - The model class or instance
     * @return {string[]} Attribute names in base-to-derived order
     * @example
     * const attributes = Metadata.getAttributes(User);
     */
    function getAttributes<V extends Model>(
      model: Constructor<V> | V
    ): string[];
  }
}
