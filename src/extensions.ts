import {
  ExtensionInstallation,
  Metadata,
  registerExtensionPack,
} from "@decaf-ts/decoration";
import { PACKAGE_NAME, VERSION } from "./version";
import {
  allowedTypes,
  getAttributes,
  getPropDesignTypes,
  isModel,
  isPropertyModel,
  modelName,
  validatableProperties,
  validationFor,
} from "./introspection";

/**
 * @description Extension pack identifier for `@decaf-ts/decorator-validation`
 * @summary Name used when registering the decorator-validation extension pack with the decoration registry
 * @const DECORATOR_VALIDATION_EXTENSION
 * @memberOf module:decorator-validation
 */
export const DECORATOR_VALIDATION_EXTENSION =
  "@decaf-ts/decorator-validation";

let registration: ReturnType<typeof registerExtensionPack> | undefined;

let libraryRegistered = false;

/**
 * @description Registers the package version in decoration metadata
 * @summary Temporarily allows metadata re-registration, registers the package name and version, and restores the previous policy in a `finally` block so the global flag cannot leak when registration throws. Runs once per module instance.
 * @function registerLibraryVersion
 * @memberOf module:decorator-validation
 */
function registerLibraryVersion(): void {
  if (libraryRegistered) return;
  Metadata.allowReregistration(true);
  try {
    Metadata.registerLibrary(PACKAGE_NAME, VERSION);
  } finally {
    Metadata.allowReregistration(false);
  }
  libraryRegistered = true;
}

/**
 * @description Installs the decorator-validation extension pack
 * @summary Registers the package version in metadata and exposes the free introspection functions on Metadata. Idempotent: repeated calls return the existing installation.
 * @returns {ExtensionInstallation} The active extension installation handle.
 * @function installDecoratorValidation
 * @memberOf module:decorator-validation
 */
export function installDecoratorValidation(): ExtensionInstallation {
  registerLibraryVersion();
  if (!registration) {
    registration = registerExtensionPack({
      name: DECORATOR_VALIDATION_EXTENSION,
      statics: {
        Metadata: {
          validationFor,
          validatableProperties,
          modelName,
          allowedTypes,
          getPropDesignTypes,
          isModel,
          isPropertyModel,
          getAttributes,
        },
      },
    });
  }
  return registration.install({ Metadata });
}

/**
 * @description Uninstalls the decorator-validation extension pack
 * @summary Disposes the active installation and clears cached registration so a later install re-registers the extension.
 * @function uninstallDecoratorValidation
 * @memberOf module:decorator-validation
 */
export function uninstallDecoratorValidation(): void {
  registration?.dispose();
  registration = undefined;
}
