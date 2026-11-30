import {
  bindDateToString,
  dateFromFormat,
  formatDate,
  parseDate,
} from "../../src/utils/dates";
import { date, Model, model, type ModelArg } from "../../src";
import * as legacy from "../fixtures/dates-legacy";

const formats = [
  "yyyy/MM/dd",
  "dd-MM-yyyy HH:mm:ss:S",
  "yyyy-MM-ddTHH:mm:ss.S",
  "yy-M-d H:m:s",
  "dd/MM/yyyy",
  "HH:mm",
  "hh:mm:ss aaa",
  "EEEE, yyyy-MM-dd",
  "EEE, d MMM yyyy",
  "MMMM d yyyy",
  "MMM d yyyy",
  "yyyyyyyy-MM-MM-dd-dd",
  "hhhhh mmmm ssss SSS",
  "yyyy.MM.dd",
  "^yyyy-MM-dd$",
  "yyyy-MM-dd [literal]",
  "[",
  "literal",
  "",
];

function outcome(run: () => unknown): unknown {
  try {
    const value = run();
    if (!(value instanceof Date)) return { value };
    return {
      time: value.getTime(),
      string: outcome(() => value.toString()),
      iso: outcome(() => value.toISOString()),
      json: outcome(() => JSON.stringify(value)),
    };
  } catch (error) {
    return { error: (error as Error).name, message: (error as Error).message };
  }
}

describe("cached date compatibility", () => {
  const earlyYear = new Date(2000, 0, 2, 3, 4, 5, 6);
  earlyYear.setFullYear(42);
  const dates = [
    new Date(2024, 0, 1),
    new Date(2024, 1, 29, 23, 59, 58, 987),
    new Date(2024, 2, 31, 0, 30),
    new Date(2024, 2, 31, 1, 30),
    new Date(2024, 9, 27, 1, 30),
    new Date(2024, 9, 27, 2, 30),
    new Date(2024, 2, 10, 1, 30),
    new Date(2024, 2, 10, 2, 30),
    new Date(2024, 10, 3, 1, 30),
    new Date(2024, 10, 3, 2, 30),
    new Date(0),
    new Date(-1),
    earlyYear,
    new Date(NaN),
  ];

  it.each(formats)(
    "preserves formatting and parsing for %j, cold and warm",
    (format) => {
      for (let pass = 0; pass < 2; pass++) {
        for (const value of dates) {
          expect(outcome(() => formatDate(value, format))).toEqual(
            outcome(() => legacy.formatDate(value, format))
          );
          expect(outcome(() => parseDate(format, value))).toEqual(
            outcome(() => legacy.parseDate(format, value))
          );
          expect(outcome(() => parseDate(format, value.getTime()))).toEqual(
            outcome(() => legacy.parseDate(format, value.getTime()))
          );
        }
        for (const value of [
          "2024-02-29T23:59:58.987Z",
          "29-02-2024 23:59:58:987",
          "01/01/24",
          "invalid",
          "",
          "2024-13-40",
        ]) {
          expect(outcome(() => dateFromFormat(value, format))).toEqual(
            outcome(() => legacy.dateFromFormat(value, format))
          );
          expect(outcome(() => parseDate(format, value))).toEqual(
            outcome(() => legacy.parseDate(format, value))
          );
        }
      }
    }
  );

  it("does not share regex lastIndex between consecutive parses", () => {
    for (let i = 1; i <= 12; i++) {
      const text = `2024-${String(i).padStart(2, "0")}-15`;
      expect(dateFromFormat(text, "yyyy-MM-dd").getTime()).toBe(
        legacy.dateFromFormat(text, "yyyy-MM-dd").getTime()
      );
    }
  });

  it("keeps formatting independent from parser validity", () => {
    expect(formatDate(dates[0], "[")).toBe("[");
    const bound = bindDateToString(new Date(dates[0]), "[")!;
    expect(bound.toString()).toBe("[");
    expect(() => dateFromFormat("[", "[")).toThrow(SyntaxError);
    expect(bound.toString()).toBe("[");
  });

  it("preserves falsy inputs, epoch zero and Date format truncation", () => {
    for (const value of [undefined, null, "", 0, NaN, false])
      expect(parseDate("yyyy-MM-dd", value as any)).toBeUndefined();
    const value = new Date(2024, 5, 10, 14, 15, 16, 789);
    const parsed = parseDate("yyyy-MM-dd", value)!;
    expect(parsed.getHours()).toBe(0);
    expect(parsed.getMilliseconds()).toBe(0);
    expect(parsed).not.toBe(value);
    expect(parseDate("yyyy-MM-dd", new Date(0))).toBeInstanceOf(Date);
  });

  it("shares formatting methods while keeping dates independent and mutable", () => {
    const first = parseDate("yyyy-MM-dd", "2024-01-01")!;
    const second = parseDate("yyyy-MM-dd", "2024-01-02")!;
    expect(first).not.toBe(second);
    expect(first.toISOString).toBe(second.toISOString);
    expect(first.toString).toBe(second.toString);
    expect(first.toISOString.name).toBe("toISOString");
    expect(first.toISOString.length).toBe(0);
    expect(() => Reflect.construct(first.toISOString, [])).toThrow(TypeError);
    first.setDate(3);
    expect(first.toString()).toBe("2024-01-03");
    expect(second.toString()).toBe("2024-01-02");
    expect(first.toISOString.call(second)).toBe("2024-01-02");
    expect(Date.prototype.toISOString.call(first)).toContain("2024-01-");
    expect(JSON.stringify(first)).toBe('"2024-01-03"');
    for (const name of ["toString", "toISOString"]) {
      expect(Object.getOwnPropertyDescriptor(first, name)).toMatchObject({
        enumerable: false,
        configurable: false,
        writable: false,
      });
    }
  });

  it("retains rejection of rebinding read-only methods, even with the same format", () => {
    for (const otherFormat of ["yyyy-MM-dd", "dd/MM/yyyy"]) {
      const value = bindDateToString(new Date(dates[0]), "yyyy-MM-dd")!;
      expect(() => bindDateToString(value, otherFormat)).toThrow(TypeError);
      const oldValue = legacy.bindDateToString(
        new Date(dates[0]),
        "yyyy-MM-dd"
      )!;
      expect(() => legacy.bindDateToString(oldValue, otherFormat)).toThrow(
        TypeError
      );
    }
  });

  it("rejects a read-only shared toString after installing toISOString", () => {
    const format = "yyyy-MM-dd";
    const method = bindDateToString(new Date(dates[0]), format)!.toString;
    const value = new Date(dates[0]);
    Object.defineProperty(value, "toString", { value: method });
    expect(() => bindDateToString(value, format)).toThrow(TypeError);
    expect(Object.getOwnPropertyDescriptor(value, "toISOString")).toMatchObject(
      {
        enumerable: false,
        configurable: false,
        writable: false,
      }
    );
  });

  it("preserves existing writable own-method descriptors", () => {
    const value = new Date(dates[0]);
    Object.defineProperty(value, "toISOString", {
      value: Date.prototype.toISOString,
      writable: true,
    });
    Object.defineProperty(value, "toString", {
      value: Date.prototype.toString,
      writable: true,
    });
    bindDateToString(value, "yyyy-MM-dd");
    bindDateToString(value, "dd/MM/yyyy");
    expect(value.toString()).toBe("01/01/2024");
    expect(
      Object.getOwnPropertyDescriptor(value, "toISOString")?.writable
    ).toBe(true);
  });

  it("keeps existing dates working after many distinct formats", () => {
    const bound = parseDate("yyyy-MM-dd", "2024-01-02")!;
    for (let i = 0; i < 300; i++) {
      const format = `yyyy-MM-dd #${i}`;
      expect(formatDate(dates[0], format)).toBe(
        legacy.formatDate(dates[0], format)
      );
      expect(dateFromFormat(`2024-01-01 #${i}`, format).getTime()).toBe(
        legacy.dateFromFormat(`2024-01-01 #${i}`, format).getTime()
      );
    }
    expect(bound.toString()).toBe("2024-01-02");
    expect(() => bindDateToString(bound, "yyyy-MM-dd")).toThrow(TypeError);
  });
});

@model()
class SharedDateAccessors extends Model {
  @date("yyyy-MM-dd")
  day?: Date;
  @date("dd-MM-yyyy HH:mm:ss:S")
  timestamp?: Date;
  constructor(value?: ModelArg<SharedDateAccessors>) {
    super(value);
  }
}

describe("shared date property accessors", () => {
  it("reuses accessors per property with independent instance storage", () => {
    const input = new Date(2024, 0, 2, 3, 4, 5, 6);
    const first = new SharedDateAccessors({ day: input, timestamp: input });
    const second = new SharedDateAccessors({ day: input, timestamp: input });
    const a = Object.getOwnPropertyDescriptor(first, "day")!;
    const b = Object.getOwnPropertyDescriptor(second, "day")!;
    expect(a.get).toBe(b.get);
    expect(a.set).toBe(b.set);
    expect(a.enumerable).toBe(true);
    expect(a.configurable).toBe(false);
    expect(first.day).not.toBe(second.day);
    expect(first.timestamp).not.toBe(first.day);
    expect(first.timestamp!.getHours()).toBe(3);
    first.day!.setDate(3);
    expect(second.day!.getDate()).toBe(2);
    expect(Object.keys(first)).toContain("day");
    expect(JSON.parse(JSON.stringify(first)).day).toBe("2024-01-03");
  });

  it("keeps inherited accessors isolated, clears values and retains values on errors", () => {
    class Child extends SharedDateAccessors {}
    const first = new Child({ day: new Date(2024, 0, 2) });
    const second = new Child({ day: new Date(2024, 0, 3) });
    const previous = second.day;
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      (second as any).day = {};
      expect(log).toHaveBeenCalledTimes(1);
      expect(second.day).toBe(previous);
    } finally {
      log.mockRestore();
    }
    (first as any).day = null;
    expect(first.day).toBeNull();
    expect(second.day!.getDate()).toBe(3);
    first.day = undefined;
    expect(first.day).toBeUndefined();
    first.day = new Date(2024, 0, 4);
    expect(first.day!.getDate()).toBe(4);
  });
});
