![Banner](./workdocs/assets/decaf-logo.svg)

# Decorator Validation

A TypeScript decorator-driven validation and model framework. It lets you:
- Define validation rules with declarative decorators on model properties (e.g., `@required`, `@min`, `@pattern`).
- Build, validate, serialize, and hash models with pluggable registries and algorithms.
- Extend validation via a registry of `Validator` classes and utilities.
- Run asynchronous validation with `@async()` and `AsyncValidator`.

> Release docs refreshed on 2025-11-26. See [workdocs/reports/RELEASE_NOTES.md](./workdocs/reports/RELEASE_NOTES.md) for ticket summaries.

### Core Concepts

*   **`@model()`**: A class decorator that turns a regular class into a validatable model and registers it in the model registry.
*   **Validation Decorators**: A rich set of decorators for defining validation rules on properties (e.g., `@required`, `@email`, `@minlength`).
*   **`Model` Class**: An abstract base class that provides validation, serialization, hashing, and comparison methods.
*   **`Validation` Class**: A static class for managing the validator registry and resolving decorators dynamically.
*   **Builders and Registries**: Pluggable systems for controlling how models are constructed, serialized, and hashed.

![Licence](https://img.shields.io/github/license/decaf-ts/decorator-validation.svg?style=plastic)
![GitHub language count](https://img.shields.io/github/languages/count/decaf-ts/decorator-validation?style=plastic)
![GitHub top language](https://img.shields.io/github/languages/top/decaf-ts/decorator-validation?style=plastic)

[![Build & Test](https://github.com/decaf-ts/decorator-validation/actions/workflows/jest-coverage.yaml/badge.svg?event=pull_request)](https://github.com/decaf-ts/decorator-validation/actions/workflows/jest-coverage.yaml)
[![CodeQL](https://github.com/decaf-ts/decorator-validation/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/decaf-ts/decorator-validation/actions/workflows/codeql-analysis.yml)[![Snyk Analysis](https://github.com/decaf-ts/decorator-validation/actions/workflows/snyk-analysis.yaml/badge.svg)](https://github.com/decaf-ts/decorator-validation/actions/workflows/snyk-analysis.yaml)
[![Release](https://github.com/decaf-ts/decorator-validation/actions/workflows/release-on-merge-pr.yml/badge.svg?event=pull_request)](https://github.com/decaf-ts/decorator-validation/actions/workflows/release-on-merge-pr.yml)

![Open Issues](https://img.shields.io/github/issues/decaf-ts/decorator-validation.svg)
![Closed Issues](https://img.shields.io/github/issues-closed/decaf-ts/decorator-validation.svg)
![Pull Requests](https://img.shields.io/github/issues-pr-closed/decaf-ts/decorator-validation.svg)
![Maintained](https://img.shields.io/badge/Maintained%3F-yes-green.svg)

![Forks](https://img.shields.io/github/forks/decaf-ts/decorator-validation.svg)
![Stars](https://img.shields.io/github/stars/decaf-ts/decorator-validation.svg)
![Watchers](https://img.shields.io/github/watchers/decaf-ts/decorator-validation.svg)

![Node Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Fdecorator-validation%2Fmaster%2Fpackage.json&label=Node&query=$.engines.node&colorB=blue)
![NPM Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Fdecorator-validation%2Fmaster%2Fpackage.json&label=NPM&query=$.engines.npm&colorB=purple)

Documentation available [here](https://decaf-ts.github.io/decorator-validation/)

Minimal size: 150.7 KB kb gzipped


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


# How to Use

This guide provides examples of the main features of `@decaf-ts/decorator-validation`.

> Decorator examples require TypeScript `experimentalDecorators` and `emitDecoratorMetadata`, plus `import "reflect-metadata";` in your entry point.

## Runtime behavior and metadata access

Importing `@decaf-ts/decorator-validation` has deliberate, declared side
effects: it installs the `Metadata.*` validation statics through
`src/overrides/overrides.ts`, registers the validation decorator category, and
registers the package version with `Metadata.registerLibrary(PACKAGE_NAME,
VERSION)`. There is no explicit install or uninstall step:

```typescript
import { Metadata, Model } from "@decaf-ts/decorator-validation";

// Installed on import; no installDecoratorValidation() call is needed.
const validation = Metadata.validationFor(User);
const properties = Metadata.validatableProperties(User);
const name = Metadata.modelName(User);
const types = Metadata.allowedTypes(User, "email");
const { designTypes } = Metadata.getPropDesignTypes(User, "email");
const isUserModel = Metadata.isModel(User);
const isAddressModel = Metadata.isPropertyModel(user, "address");
const attributes = Metadata.getAttributes(User); // also Model.getAttributes(User)
```

`Model.getAttributes`, `Model.isModel`, and `Model.isPropertyModel` delegate to
the corresponding `Metadata` statics. Validation decorators register their
factories through `Metadata.registerDecorator(DecoratorCategories.DECORATORS,
...)`, and `ModelBuilder`/`AttributeBuilder` load extra fluent helpers from the
`Metadata` `MODEL_BUILDER`/`ATTRIBUTE_BUILDER` categories (for example the
db-decorators helpers such as `generated`, `hash`, and `composed`).

`package.json#sideEffects` truthfully lists the root barrel, override, and
validation modules that perform import-time registration. The earlier SAA-5410
explicit-install design (`installDecoratorValidation()` /
`uninstallDecoratorValidation()`, `src/introspection.ts`, and
`src/extensions.ts`) was rejected and reverted, so consumers use the
`Metadata`/`Model` statics directly instead of calling an installer.

## Creating a Model

`@model()` is the entry point for a validatable model. It registers the class in the model registry so `Model.build` and deserialization can rebuild it.

```typescript
import { model, Model, ModelArg } from "@decaf-ts/decorator-validation";

@model()
class User extends Model {
  name!: string;
  email!: string;

  constructor(arg?: ModelArg<User>) {
    super(arg);
  }
}
```

### Static Members on Models

`@model()` copies the original class's own static members (and those inherited along its constructor-prototype chain) onto the decorated constructor, so static fields, methods, getters/setters, and symbols remain available on the exported class.

```typescript
@model()
class Account extends Model {
  static currency = "USD";
  static count = 0;

  static nextName() {
    return `account-${++Account.count}`;
  }

  constructor(arg?: ModelArg<Account>) {
    super(arg);
  }
}

Account.currency; // "USD"
Account.nextName(); // "account-1"
```

Inside a copied static method `this` refers to the decorated wrapper constructor, not the original class. Reference the declaring class explicitly (as `Account.count` above) when a static method reads or writes private static fields (`#field`), because the wrapper does not share the original class's private brand.

## Validation Decorators

Validation decorators are lowercase and declared on properties. Comparison decorators use short aliases: `@eq`, `@diff`, `@lt`, `@lte`, `@gt`, `@gte`.

```typescript
import {
  model,
  Model,
  ModelArg,
  required,
  email,
  minlength,
  maxlength,
  pattern,
} from "@decaf-ts/decorator-validation";

@model()
class User extends Model {
  @required()
  name!: string;

  @required()
  @email()
  email!: string;

  @minlength(8)
  @maxlength(72)
  password!: string;

  @pattern(/^[a-z0-9-]+$/i)
  slug!: string;

  constructor(arg?: ModelArg<User>) {
    super(arg);
  }
}
```

## Validating a Model

Call `hasErrors()` on an instance. It returns `ModelErrorDefinition` when validation fails and `undefined` when the instance is valid.

```typescript
const user = new User();
const errors = user.hasErrors();

if (errors) {
  console.log("Validation errors:", errors);
}
```

### Ignoring Properties

Pass property names to `hasErrors(...)` to skip them during validation.

```typescript
const user = new User();
const errors = user.hasErrors("password");
```

For asynchronous models, `hasErrors()` returns a `Promise<ModelErrorDefinition | undefined>`:

```typescript
const asyncErrors = await asyncUser.hasErrors();
```

## Serialization and Hashing

`Model` provides `serialize()`, `hash()`, `equals()`, `compare()`, `deserialize()`, and `build()`.

```typescript
const user = new User({
  name: "John Doe",
  email: "john.doe@example.com",
});

const serializedUser = user.serialize();
const userHash = user.hash();

const restored = Model.deserialize(serializedUser);
```

## Model Construction

Use the constructor for typed input, and `Model.build` when rebuilding from plain data. When the input is a plain object, pass the registered model name as the second argument.

```typescript
const user1 = new User({ name: "Jane Doe" });

const user2 = Model.build(
  { name: "John Smith", email: "john.smith@example.com" },
  "User"
);

// Serialized payloads include ModelKeys.ANCHOR ("__model"), which
// Model.deserialize uses to rebuild the model by registered name.
const rebuilt = Model.deserialize(user.serialize());
```

## Dynamic Models with `ModelBuilder`

Use `ModelBuilder` when the model definition itself must be generated.

```typescript
import { ModelBuilder } from "@decaf-ts/decorator-validation";

const builder = ModelBuilder.builder();
builder.setName("DynamicUser");
const nameAttr = builder.string("name");
nameAttr.required();
nameAttr.minlength(2);
const ageAttr = builder.number("age");
ageAttr.required();
ageAttr.min(10);
builder.listOf("names").ofPrimitives(String);
builder
  .listOf("children")
  .ofModel()
  .setName("DynamicChild")
  .string("nickname")
  .required();

const DynamicUser = builder.build();
const instance = new DynamicUser({ name: "Bob", age: 21 });
```

## Lists and Structured Types

Use `@type(...)` for typed object properties and `@list(Model)` for lists of models. Elements of a `@list(SomeModel)` property must be instances of that `@model()` class (or plain objects that the constructor rebuilds through the model registry).

```typescript
import { list, model, Model, ModelArg, type } from "@decaf-ts/decorator-validation";

@model()
class LineItem extends Model {
  @type(Number)
  qty!: number;

  constructor(arg?: ModelArg<LineItem>) {
    super(arg);
  }
}

@model()
class Order extends Model {
  @list(LineItem)
  items!: LineItem[];

  constructor(arg?: ModelArg<Order>) {
    super(arg);
  }
}

const order = new Order({ items: [new LineItem({ qty: 2 })] });
```

Do not model structured list elements as a plain TypeScript interface paired with `@list(Object)`; an interface has no runtime identity, so elements get no model validation, serialization, or registry lookup.

## Custom Validators

Create a `Validator` subclass and register it under a key with `@validator(KEY)`. Implement `hasErrors(value, options)` returning an error message or `undefined`. Then build a decorator with `innerValidationDecorator` and `apply` from `@decaf-ts/decoration`.

```typescript
import { apply } from "@decaf-ts/decoration";
import {
  innerValidationDecorator,
  model,
  Model,
  ModelArg,
  type,
  Validator,
  validator,
  ValidatorOptions,
} from "@decaf-ts/decorator-validation";

const GTIN_KEY = "gtin";

@validator(GTIN_KEY)
class GtinValidator extends Validator {
  constructor(message: string = "Invalid GTIN") {
    super(message, "string", "number");
  }

  hasErrors(
    value: string | number,
    options?: ValidatorOptions
  ): string | undefined {
    const raw = String(value);
    if (!/^\d{14}$/.test(raw))
      return this.getMessage(options?.message || this.message);
    return undefined;
  }
}

const gtin = (message: string = "Invalid GTIN") =>
  apply(
    innerValidationDecorator(gtin, GTIN_KEY, {
      message,
      async: false,
    }),
    type([String, Number])
  );

@model()
class Product extends Model {
  @gtin()
  gtinNumber!: string | number;

  constructor(arg?: ModelArg<Product>) {
    super(arg);
  }
}

const product = new Product({ gtinNumber: "123" });
const errors = product.hasErrors();
```

If the validator class is not decorated with `@validator(...)`, register it with a definition object:

```typescript
import { Validation } from "@decaf-ts/decorator-validation";

Validation.register({
  validator: GtinValidator,
  validationKey: GTIN_KEY,
  save: true,
});
```

`Validation.register(new GtinValidator())` alone does **not** bind the validator to `GTIN_KEY`; prefer `@validator(KEY)` or the definition-object form above.

## Asynchronous Validation

Mark an async model with `@async()` and extend `AsyncValidator` for async rules. `hasErrors()` then returns a `Promise`.

```typescript
import { async, AsyncValidator, model, Model, ModelArg } from "@decaf-ts/decorator-validation";

@model()
@async()
class AsyncUser extends Model<true> {
  name!: string;

  constructor(arg?: ModelArg<AsyncUser>) {
    super(arg);
  }
}

const user = new AsyncUser({ name: "Jane" });
const errors = await user.hasErrors();
```

## Date Operations

`DateBuilder` is a fluent builder with static factories such as `DateBuilder.Days(...)`, `DateBuilder.NextDays(...)`, and `DateBuilder.YearsAgo(...)`. Its constructor is private.

```typescript
import { DateBuilder } from "@decaf-ts/decorator-validation";

const inFiveDays = DateBuilder.Days(5).from(new Date());
const fiveDaysAgo = DateBuilder.Days(5).until(new Date());
const nextWeek = DateBuilder.NextDays(7);
const plus = DateBuilder.Years(1).Months(2).Days(3).from(new Date(2020, 0, 1));
```

## FAQ / Known Issues

- **`@minLength` / `@maxLength` is not exported**: use lowercase `@minlength` / `@maxlength`. The metadata keys are `ValidationKeys.MIN_LENGTH` and `ValidationKeys.MAX_LENGTH`.
- **Comparison decorator names**: use `@eq`, `@diff`, `@lt`, `@lte`, `@gt`, `@gte`; `@equals`, `@greaterThan`, `@lessThan`, etc. are not decorator exports. The metadata keys remain `equals`, `different`, `lessThan`, `greaterThan`.
- **`description` is undefined**: `@description` is exported by `@decaf-ts/decoration`, not this package. Import it from `@decaf-ts/decoration` and read it with `Model.describe(model)` / `Model.describe(model, prop)`.
- **`Model.ANCHOR` does not exist**: the serializer anchor lives at `ModelKeys.ANCHOR` (`"__model"`). For plain objects, call `Model.build(obj, "RegisteredModelName")`; `Model.build` needs the registered class name because a plain object is not a `Model` instance.
- **`new User(data)` did not copy properties**: ensure the class is decorated with `@model()` and, in TypeScript, forward the argument with `constructor(arg?: ModelArg<User>) { super(arg); }`. The model constructor runs the global model builder (`Model.fromModel` by default) against the constructor argument.
- **Custom validator never runs**: registering an instance with `Validation.register(new MyValidator())` has no key to attach to. Decorate the validator class with `@validator(MY_KEY)` or call `Validation.register({ validator: MyValidator, validationKey: MY_KEY, save: true })`.
- **Async validation returns a Promise**: `hasErrors()` returns `Promise<ModelErrorDefinition | undefined>` for models marked `@async()` (type them as `Model<true>` for compile-time accuracy). Await it or pass `async` explicitly to `validate(model, true)`.
- **`@list(Object)` leaves elements unvalidated**: declare a `@model()` element class and use `@list(ElementModel)` for structured lists; pass actual model instances or data the model builder can rebuild.
- **`@date` accepts strings, numbers, and `Date`**: strings are converted with `new Date(value)`; invalid dates such as `"2023-02-31"` fail validation. Use the format argument to control how dates serialize.


### Related

[![decaf-ts](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=decaf-ts)](https://github.com/decaf-ts/decaf-ts)
[![Reflection](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=reflection)](https://github.com/decaf-ts/reflection)

### Social

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/TiagoVenceslau/)

#### Languages

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![NodeJS](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![ShellScript](https://img.shields.io/badge/Shell_Script-121011?style=for-the-badge&logo=gnu-bash&logoColor=white)

## Getting help

If you have bug reports, questions or suggestions please [create a new issue](https://github.com/decaf-ts/ts-workspace/issues/new/choose).

## Contributing

I am grateful for any contributions made to this project. Please read [this](./workdocs/tutorials/Contributing.md) to get started.

## Supporting

The first and easiest way you can support it is by [Contributing](./workdocs/tutorials/Contributing.md). Even just finding a typo in the documentation is important.

Financial support is always welcome and helps keep both me and the project alive and healthy.

So if you can, if this project in any way. either by learning something or simply by helping you save precious time, please consider donating.

## License

This project is released under the [Mozilla Public License 2.0](./LICENSE.md).

By developers, for developers...
