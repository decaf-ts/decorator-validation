# Decorator Validation – Detailed Description

Decorator Validation is a TypeScript library that centers on two complementary pillars:

## 1. Declarative validation via decorators

- Property decorators: `@required`, `@min`, `@max`, `@step`, `@minlength`, `@maxlength`, `@pattern`, `@email`, `@url`, `@type`, `@date`, `@password`, `@list`, `@set`, `@option`, `@eq`, `@diff`, `@lt`, `@lte`, `@gt`, `@gte`, plus the `@async()` class flag for asynchronous validation.
- Decorator names are lowercase (for example `@minlength`, not `@minLength`). Comparison decorators are short aliases; the underlying metadata keys are still `ValidationKeys.EQUALS`, `ValidationKeys.DIFFERENT`, `ValidationKeys.LESS_THAN`, `ValidationKeys.GREATER_THAN`, etc.
- Each decorator writes strongly-typed metadata using `reflect-metadata` and the shared `ValidationKeys.REFLECT` keying convention, so validators can later interpret the rules consistently.
- Decorator factories live in `src/validation/decorators/` (split into `base`, `required`, `range`, `string`, `types`, `comparison` with an `index` barrel) and are backed by concrete `Validator` classes in `src/validation/Validators/*` that implement the actual validation logic. The `@validator(...)` class decorator in `src/validation/Validators/decorators.ts` registers a validator class under one or more keys.

## 2. A model system tailored for validation, building, hashing, and serialization

- Models are ordinary classes marked with `@model()` (`src/model/decorators.ts`). The decorator replaces the constructor, keeps the original prototype for `instanceof`, copies static members from the original class and its constructor-prototype chain onto the wrapper constructor (via `inheritConstructorStatics` from `@decaf-ts/decoration`) without linking the wrapper's constructor prototype chain, redefines `name` as a non-writable/configurable property, runs the global model builder (`Model.getBuilder()`, defaulting to `ModelRegistryManager.fromModel`), registers the class in the model registry, and tags reflection metadata for identification.
  - Static fields, methods, getters/setters, symbols, and non-enumerable statics declared on the model (or its base classes) remain available on the decorated class.
  - `this` in a copied static method is the decorated wrapper constructor, so static reads/writes act on the exported class. Static methods that access private static fields (`#field`) must reference the declaring class explicitly because the wrapper has no private brand.
- Additional class-level decorators configure algorithms:
  - `@hashedBy(algorithm, ...args)` to define the model hashing implementation.
  - `@serializedBy(serializer, ...args)` to define the serialization strategy.
  - `@description(text)` is provided by `@decaf-ts/decoration`; read it with `Model.describe(model)` or `Model.describe(model, prop)`.
- The `Model` class (`src/model/Model.ts`) provides:
  - A `ModelRegistryManager` for registering and retrieving model constructors by name, enabling rebuild/deserialize flows.
  - Validation integration (`src/model/validation/`: `plan`, `rules`, `nested`, `validate`, `index`) that runs the registered validators against metadata collected by decorators.
  - Utility methods and metadata helpers to identify models, fetch metadata, compare instances, build instances from plain data, and orchestrate hashing/serialization strategies.

## Core runtime architecture

- **Validation namespace (`src/validation/Validation.ts`)**:
  - Manages a pluggable `IValidatorRegistry` so custom `Validator` implementations can be registered, migrated, and queried.
  - Exposes helper utilities: `Validation.key(key)` for metadata keying, `Validation.keys()` to list available validator keys, `register(...)` and `get(...)` to manage validators, and decorator registration to link a metadata key to its decorator for dynamic use.
- **Validator classes (`src/validation/Validators/*`)**:
  - `BaseValidator.ts` defines common behaviors; concrete validators (`RequiredValidator`, `MinValidator`, `PatternValidator`, etc.) implement `hasErrors`.
  - `ValidatorRegistry.ts` stores validator instances keyed by `ValidationKeys` constants.
  - `constants.ts` defines `DEFAULT_ERROR_MESSAGES`, `DEFAULT_PATTERNS`, `ValidationKeys`, and `ComparisonValidationKeys`.
  - `decorators/` in `src/validation/` contains decorator sugar for directly registering standard validators and building metadata using `@decaf-ts/decoration` utilities (split into `base`, `required`, `range`, `string`, `types`, `comparison` with an `index` barrel).
- **Utilities (`src/utils/*`)**:
  - Dates (`DateBuilder` and date formatting), equality, hashing, serialization/serializers, strings, types, registry, and a `PathProxy` to traverse nested properties and apply metadata.

## Import-time runtime behavior

- Importing the package entry point (`src/index.ts`) installs the validation
  statics on the shared `Metadata` namespace through `src/overrides/overrides.ts`:
  `validationFor`, `validatableProperties`, `modelName`, `allowedTypes`,
  `getPropDesignTypes`, `isModel`, `isPropertyModel`, and `getAttributes`.
- `Model.getAttributes`, `Model.isModel`, and `Model.isPropertyModel` delegate
  to those `Metadata` statics.
- The entry point also calls `Metadata.registerLibrary(PACKAGE_NAME, VERSION)` on
  import, so `@decaf-ts/decorator-validation` appears in `Metadata.libraries()`.
- Validation decorators register their factories with
  `Metadata.registerDecorator(DecoratorCategories.DECORATORS, ...)`.
- `ModelBuilder` and `AttributeBuilder` load additional fluent helpers from the
  `Metadata` `MODEL_BUILDER` and `ATTRIBUTE_BUILDER` decorator categories at
  construction time, which is how packages such as `@decaf-ts/db-decorators`
  add `generated`, `hash`, `composed`, `composedFromKeys`, `version`, and
  `transient` to the builder.
- `package.json#sideEffects` truthfully lists the root barrel, override, and
  validation modules that perform this load-time registration.
- The SAA-5410 explicit-install architecture (install/uninstall facades,
  `installDecoratorValidation`/`uninstallDecoratorValidation`, and the removed
  `src/introspection.ts` and `src/extensions.ts` helpers) was rejected and
  reverted; the import-time static APIs are the supported contract.

## Module structure

The restored public root runtime export surface is unchanged from the pre-SAA-5410 baseline (131 root exports; the rejected SAA-5410 HEAD surface of 142 additionally exposed 8 free introspection helpers and 3 extension exports, all removed in the revert). Three previously monolithic source files were split into focused module folders with index barrels:

- **`src/validation/decorators/`** — validation decorator factories:
  - `base.ts` — shared metadata/validation decorator helpers (`validationMetadata`, `innerValidationDecorator`, `@async`)
  - `required.ts` — `@required`
  - `range.ts` — `@min`, `@max`, `@step`
  - `string.ts` — `@minlength`, `@maxlength`, `@pattern`, `@email`, `@url`, `@password`
  - `types.ts` — `@type`, `@date`, `@list`, `@set`, `@option`, plus `TypeConstructor`, `TypeMetadata`, `DateMetadata`, `ListMetadata`
  - `comparison.ts` — `@eq`, `@diff`, `@lt`, `@lte`, `@gt`, `@gte`
  - `index.ts` — barrel re-exporting the decorator factories
- **`src/model/Builder/`** — dynamic `ModelBuilder` implementation:
  - `helpers.ts` — buildable-model and metadata payload helpers (`BuildableModel`, `isMetadataPayload`, `asMeta`, `resolveMessage`, `patternFromString`, `resolveComparison`)
  - `types.ts` — `DecorateOption`
  - `BaseAttributeBuilder.ts` — shared attribute-builder base
  - `ValueAttributeBuilder.ts` — value/property validators on attributes
  - `ComparisonAttributeBuilder.ts` — comparison attribute validators
  - `AttributeBuilder.ts` — concrete attribute builder facade
  - `ListAttributeBuilder.ts` — list/set element builders (`ofPrimitives`, `ofModel`)
  - `ModelBuilder.ts` — the `ModelBuilder` class
  - `index.ts` — public barrel (`ModelBuilder`, `AttributeBuilder`, `DecorateOption`)
- **`src/model/validation/`** — model validation engine:
  - `plan.ts` — compiled validation plan types and `getValidationPlan`
  - `rules.ts` — rule and decorator execution (`validateRules`, `validateDecorator`, `validateDecorators`)
  - `nested.ts` — nested-model validation (`getNestedValidationErrors`, `validateChildValue`, `getChildNestedPropsToIgnore`)
  - `validate.ts` — model-level `validate`
  - `index.ts` — barrel re-exporting validation integration functions and compiled-plan types

## Intent of the library

- Provide a cohesive, decorator-first developer experience for enforcing validation constraints on model classes.
- Ensure that validation, model lifecycle (build/serialize/hash), and metadata are consistent and extensible through registries.
- Allow advanced composition (custom validators, alternative registries) without changing consumer code.

## Design principles

- **Declarative over imperative**: constraints live next to the properties they validate.
- **Extensibility**: registries and helper factories allow swapping implementations without changing consumer code.
- **Type safety**: metadata and decorators are typed; validators advertise supported types; utility functions use narrow types where practical.
- **Separation of concerns**: decorators express intent; `Validator` classes implement behavior; `Model` provides lifecycle utilities.
