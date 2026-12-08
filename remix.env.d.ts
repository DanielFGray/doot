/// <reference types="@remix-run/dev" />
/// <reference types="@remix-run/node/globals" />

// stolen^Winlined from https://github.com/total-typescript/ts-reset

type WidenLiteral<T> = T extends string
  ? string
  : T extends number
  ? number
  : T extends boolean
  ? boolean
  : T extends bigint
  ? bigint
  : T extends symbol
  ? symbol
  : T;

type Truthy<T> = T extends false | 0 | "" | null | undefined | 0n
  ? never
  : T;

interface JSON {
  parse(text: string, reviver?: (this: any, key: string, value: any) => any): unknown
}

interface Body {
  json(): Promise<unknown>
}

interface Set<T> {
  has(value: T | (WidenLiteral<T> & {})): boolean;
}

interface ReadonlySet<T> {
  has(value: T | (WidenLiteral<T> & {})): boolean;
}

interface BooleanConstructor {
  new (value?: any): Boolean;
  <T>(value?: T): value is Truthy<T>;
  readonly prototype: Boolean;
}

interface Array<T> {
  filter(predicate: BooleanConstructor, thisArg?: any): Truthy<T>[]
}

interface ReadonlyArray<T> {
  filter(predicate: BooleanConstructor, thisArg?: any): Truthy<T>[]
}

interface ArrayConstructor {
  isArray(arg: any): arg is unknown[];
}

interface ReadonlyArray<T> {
  includes(
    searchElement: T | (WidenLiteral<T> & {}),
    fromIndex?: number,
  ): searchElement is T;
}

interface Array<T> {
  includes(
    searchElement: T | (WidenLiteral<T> & {}),
    fromIndex?: number,
  ): boolean;
}
