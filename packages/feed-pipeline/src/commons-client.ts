/** What the choice of photos needs to know about a file of Wikimedia Commons. */
export interface CommonsFile {
  /** "File:Lake Tahoe.jpg" */
  readonly title: string;
  readonly mime: string;
  readonly width: number;
  readonly height: number;
  /** The address of the copy that is 1920 pixels wide. */
  readonly thumbnail: string;
  readonly uploadedAt: Date;
  /** When somebody last changed its page, which holds the credit and the licence. */
  readonly editedAt: Date;
  /** A code such as "cc-by-sa-4.0"; empty when Commons has none for it. */
  readonly license: string;
  /** HTML, like the attribution. */
  readonly artist: string;
  /** The credit that the licensor asks for, if it is not just the artist. */
  readonly attribution: string;
  /** Such as "featured" or "quality". */
  readonly assessments: readonly string[];
  readonly categories: readonly string[];
}

export interface Commons {
  search(text: string): Promise<readonly CommonsFile[]>;
}

type MetadataField =
  "Artist" | "Attribution" | "License" | "Assessments" | "Categories";

interface ApiPage {
  readonly pageid: number;
  readonly title: string;
  readonly imageinfo?: readonly {
    readonly timestamp: string;
    readonly mime: string;
    readonly width: number;
    readonly height: number;
    readonly thumburl: string;
    readonly extmetadata: Readonly<
      Partial<Record<MetadataField, { readonly value: string | number }>>
    >;
  }[];
  readonly revisions?: readonly { readonly timestamp: string }[];
}

interface ApiAnswer {
  readonly error?: { readonly code: string; readonly info: string };
  readonly query?: { readonly pages?: readonly ApiPage[] };
  /** What to add to the same question for the next part of the answer. */
  readonly continue?: Readonly<Record<string, string>>;
}

const service = "https://commons.wikimedia.org/w/api.php";
const metadata: readonly MetadataField[] = [
  "Artist",
  "Attribution",
  "License",
  "Assessments",
  "Categories",
];
const question = {
  action: "query",
  format: "json",
  formatversion: "2",
  // Lets the servers send us away while they are behind with their own work.
  maxlag: "5",
  generator: "search",
  gsrnamespace: "6",
  gsrlimit: "50",
  // An order that does not change between two parts of the answer.
  gsrsort: "create_timestamp_asc",
  prop: "imageinfo|revisions",
  iiprop: "url|size|mime|timestamp|extmetadata",
  iiurlwidth: "1920",
  iiextmetadatalanguage: "en",
  iiextmetadatafilter: metadata.join("|"),
  rvprop: "timestamp",
};

/**
 * The servers may be busy or have a problem, and both pass. How many seconds to
 * wait before each new try, unless they say it themselves.
 */
const pauses = [5, 10, 20, 40, 80];
const second = 1000;
/** A connection that hangs counts as a failure, which is tried again. */
const requestLimit = 60 * second;

function readFile({ title, imageinfo, revisions }: ApiPage): CommonsFile[] {
  const [info] = imageinfo ?? [];
  const [revision] = revisions ?? [];
  if (!info || !revision) return [];

  const field = (name: MetadataField) =>
    String(info.extmetadata[name]?.value ?? "");
  const list = (name: MetadataField) => field(name).split("|").filter(Boolean);
  return [
    {
      title,
      mime: info.mime,
      width: info.width,
      height: info.height,
      // Without the marks that tell Wikimedia where its links are used.
      thumbnail: info.thumburl.replace(/\?.*/, ""),
      uploadedAt: new Date(info.timestamp),
      editedAt: new Date(revision.timestamp),
      license: field("License"),
      artist: field("Artist"),
      attribution: field("Attribution"),
      assessments: list("Assessments"),
      categories: list("Categories"),
    },
  ];
}

/**
 * A client that keeps the rules of Wikimedia for robots: it says who it is, asks
 * one question at a time and goes away when the servers are busy.
 */
export function createCommons({
  fetch,
  wait,
  contact,
}: {
  readonly fetch: typeof globalThis.fetch;
  readonly wait: (milliseconds: number) => Promise<void>;
  /** A page that tells who is behind the requests. */
  readonly contact?: string | undefined;
}): Commons {
  const agent = [
    "MomentumFeedBot/1.0",
    contact && `(${contact})`,
    `node/${process.versions.node}`,
  ]
    .filter(Boolean)
    .join(" ");

  async function ask(
    parameters: Readonly<Record<string, string>>,
    [pause, ...laterPauses]: readonly number[] = pauses,
  ): Promise<ApiAnswer> {
    const started = performance.now();
    const response = await fetch(
      `${service}?${new URLSearchParams(parameters)}`,
      {
        headers: { "User-Agent": agent },
        signal: AbortSignal.timeout(requestLimit),
      },
    ).catch(() => null);
    // An answer cut off on the way is no answer either.
    const answer = response?.ok
      ? ((await response.json().catch(() => null)) as ApiAnswer | null)
      : null;
    if (answer && !answer.error) {
      // An answer that took long was hard to make.
      const tookLong = performance.now() - started > second;
      await wait(tookLong ? 5 * second : second / 4);
      return answer;
    }

    if (pause === undefined) {
      throw new Error(
        answer?.error?.info ??
          (response
            ? `Commons answered with status ${response.status}.`
            : "Commons cannot be reached."),
      );
    }
    const asked = Number(response?.headers.get("retry-after"));
    await wait((asked || pause) * second);
    return ask(parameters, laterPauses);
  }

  return {
    async search(text) {
      const start = { ...question, gsrsearch: text };
      const pages = new Map<number, ApiPage>();
      let next: ApiAnswer["continue"] = {};
      while (next) {
        const answer = await ask({ ...start, ...next });
        for (const page of answer.query?.pages ?? []) {
          pages.set(page.pageid, { ...pages.get(page.pageid), ...page });
        }
        next = answer.continue;
      }
      return [...pages.values()].flatMap(readFile);
    },
  };
}
