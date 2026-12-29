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
