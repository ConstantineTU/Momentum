// What browsers and Node both have. The DOM library would bring the whole page
// along, which the core must not touch.
declare class URL {
  constructor(address: string);
  static canParse(address: string): boolean;
  readonly protocol: string;
  readonly host: string;
  readonly hostname: string;
  readonly port: string;
  readonly href: string;
}

declare class URLSearchParams {
  constructor(query: Readonly<Record<string, string>>);
}

declare class Blob {
  readonly size: number;
  readonly type: string;
}
