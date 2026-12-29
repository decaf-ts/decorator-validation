/**
 * @module decorator-validation/model/Builder/ValueAttributeBuilder
 * @description Value-level fluent validator methods for attribute builders.
 */
import { Constructor } from "@decaf-ts/decoration";
import {
  date,
  email,
  list,
  max,
  maxlength,
  min,
  minlength,
  option,
  password,
  pattern,
  required,
  step,
  type,
  url,
} from "../../validation/decorators";
import { ValidationKeys } from "../../validation/Validators/constants";
import { BaseAttributeBuilder } from "./BaseAttributeBuilder";
import {
  asMeta,
  BuildableModel,
  patternFromString,
  resolveMessage,
} from "./helpers";

/**
 * @description Fluent value validator builder
 * @summary Exposes the standard validation decorators (`required`, `min`, `max`, `step`,
 * `minlength`, `maxlength`, `pattern`, `email`, `url`, `type`, `date`, `password`, `list`,
 * `set`, `enum`, `option`) as chainable methods on an attribute builder.
 * @class ValueAttributeBuilder
 * @memberOf module:decorator-validation
 */
export class ValueAttributeBuilder<
  M extends BuildableModel,
  N extends keyof M,
  T,
> extends BaseAttributeBuilder<M, N, T> {
  required(messageOrMeta?: string | Record<string, any>) {
    const meta = asMeta(messageOrMeta);
    const message =
      typeof messageOrMeta === "string"
        ? messageOrMeta
        : resolveMessage(meta);
    return this.decorate(required(message));
  }

  min(
    valueOrMeta: number | Date | string | Record<string, any>,
    message?: string
  ) {
    const meta = asMeta(valueOrMeta);
    const value =
      meta?.[ValidationKeys.MIN] ??
      (meta ? undefined : (valueOrMeta as number | Date | string));
    if (value === undefined)
      throw new Error(`Missing ${ValidationKeys.MIN} for ${String(this.attr)}`);
    return this.decorate(min(value, resolveMessage(meta, message)));
  }

  max(
    valueOrMeta: number | Date | string | Record<string, any>,
    message?: string
  ) {
    const meta = asMeta(valueOrMeta);
    const value =
      meta?.[ValidationKeys.MAX] ??
      (meta ? undefined : (valueOrMeta as number | Date | string));
    if (value === undefined)
      throw new Error(`Missing ${ValidationKeys.MAX} for ${String(this.attr)}`);
    return this.decorate(max(value, resolveMessage(meta, message)));
  }

  step(valueOrMeta: number | Record<string, any>, message?: string) {
    const meta = asMeta(valueOrMeta);
    const value =
      meta?.[ValidationKeys.STEP] ??
      (meta ? undefined : (valueOrMeta as number));
    if (value === undefined)
      throw new Error(
        `Missing ${ValidationKeys.STEP} for ${String(this.attr)}`
      );
    return this.decorate(step(value, resolveMessage(meta, message)));
  }

  minlength(valueOrMeta: number | Record<string, any>, message?: string) {
    const meta = asMeta(valueOrMeta);
    const value =
      meta?.[ValidationKeys.MIN_LENGTH] ??
      (meta ? undefined : (valueOrMeta as number));
    if (value === undefined)
      throw new Error(
        `Missing ${ValidationKeys.MIN_LENGTH} for ${String(this.attr)}`
      );
    return this.decorate(minlength(value, resolveMessage(meta, message)));
  }

  maxlength(valueOrMeta: number | Record<string, any>, message?: string) {
    const meta = asMeta(valueOrMeta);
    const value =
      meta?.[ValidationKeys.MAX_LENGTH] ??
      (meta ? undefined : (valueOrMeta as number));
    if (value === undefined)
      throw new Error(
        `Missing ${ValidationKeys.MAX_LENGTH} for ${String(this.attr)}`
      );
    return this.decorate(maxlength(value, resolveMessage(meta, message)));
  }

  pattern(
    valueOrMeta: RegExp | string | Record<string, any>,
    message?: string
  ) {
    const meta = asMeta(valueOrMeta);
    const rawPattern =
      meta?.[ValidationKeys.PATTERN] ??
      (meta ? undefined : (valueOrMeta as RegExp | string));
    const regex = patternFromString(rawPattern) ?? /.*/;
    return this.decorate(pattern(regex, resolveMessage(meta, message)));
  }

  email(messageOrMeta?: string | Record<string, any>) {
    const meta = asMeta(messageOrMeta);
    const message =
      typeof messageOrMeta === "string"
        ? messageOrMeta
        : resolveMessage(meta);
    return this.decorate(email(message));
  }

  url(messageOrMeta?: string | Record<string, any>) {
    const meta = asMeta(messageOrMeta);
    const message =
      typeof messageOrMeta === "string"
        ? messageOrMeta
        : resolveMessage(meta);
    return this.decorate(url(message));
  }

  type(
    valueOrMeta:
      | Constructor
      | (() => Constructor)
      | (Constructor | (() => Constructor))[]
      | Record<string, any>,
    message?: string
  ) {
    const meta = asMeta(valueOrMeta);
    const types =
      meta?.customTypes ?? meta?.type ?? (meta ? undefined : valueOrMeta);
    return this.decorate(
      type(types as any, resolveMessage(meta, message))
    );
  }

  date(formatOrMeta?: string | Record<string, any>, message?: string) {
    const meta = asMeta(formatOrMeta);
    const format =
      meta?.[ValidationKeys.FORMAT] ??
      (meta ? undefined : (formatOrMeta as string));
    return this.decorate(date(format, resolveMessage(meta, message)));
  }

  password(
    valueOrMeta?: RegExp | string | Record<string, any>,
    message?: string
  ) {
    const meta = asMeta(valueOrMeta);
    const rawPattern =
      meta?.[ValidationKeys.PATTERN] ??
      (meta ? undefined : (valueOrMeta as RegExp | string | undefined));
    const regex = patternFromString(rawPattern);
    return this.decorate(password(regex, resolveMessage(meta, message)));
  }

  list(
    clazzOrMeta:
      | Constructor
      | (() => Constructor)
      | (Constructor | (() => Constructor))[]
      | Record<string, any>,
    collection?: "Array" | "Set",
    message?: string
  ) {
    const meta = asMeta(clazzOrMeta);
    const clazz = meta?.clazz ?? (meta ? undefined : clazzOrMeta);
    const typeOfCollection =
      (meta?.type as "Array" | "Set" | undefined) ?? collection;
    return this.decorate(
      list(clazz as any, typeOfCollection, resolveMessage(meta, message))
    );
  }

  set(clazzOrMeta: Constructor | Record<string, any>, message?: string) {
    if (asMeta(clazzOrMeta)) return this.list(clazzOrMeta);
    return this.list(clazzOrMeta, "Set", message);
  }

  enum(
    valueOrMeta: any[] | Record<any, any> | Record<string, any>,
    message?: string
  ) {
    const meta = asMeta(valueOrMeta);
    const values =
      meta?.[ValidationKeys.ENUM] ?? (meta ? undefined : valueOrMeta);
    return this.decorate(option(values as any, resolveMessage(meta, message)));
  }

  option(value: any[] | Record<any, any>, message?: string) {
    return this.enum(value, message);
  }
}
