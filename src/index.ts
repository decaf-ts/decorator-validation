/**
 * @module decorator-validation
 * @description TypeScript decorator-based validation library
 * @summary This module provides a comprehensive validation framework using TypeScript decorators.
 * It exposes utility functions, validation decorators, and model-related functionality for
 * implementing type-safe, declarative validation in TypeScript applications. Importing this
 * entry point deliberately runs side effects: `./overrides` installs the `Metadata` validation
 * statics (`validationFor`, `validatableProperties`, `modelName`, `allowedTypes`,
 * `getPropDesignTypes`, `isModel`, `isPropertyModel`, `getAttributes`), `./validation` registers
 * the standard decorators, and the root registers its library version with
 * `Metadata.registerLibrary(PACKAGE_NAME, VERSION)`. The SAA-5410 explicit-install facade
 * architecture was rejected and reverted; there is no `installDecoratorValidation()` call.
 */
import { Metadata } from "@decaf-ts/decoration";
import { PACKAGE_NAME, VERSION } from "./version";

import "./validation";
import "./overrides";

export * from "./overrides";
export * from "./constants";
export * from "./types";
export * from "./utils";
export * from "./validation";
export * from "./model";
export * from "./version";

Metadata.registerLibrary(PACKAGE_NAME, VERSION);
