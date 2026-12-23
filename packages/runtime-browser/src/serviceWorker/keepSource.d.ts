// Types of keepSource.js (JS: imported by the SW, which can't transpile its own code).

export declare const KEEP_SOURCE: "@keepSource";

/** The property (non enumerable) holding `KeptSource` on functions. Prefer `sourceOf()` */
export declare const SOURCE_KEY: "__famiprog_keepSource";

export interface KeptSource {
    /** of the original file */
    url: string;
    /** 1-based, in the original file */
    line: number;
    /** from the declaration (incl. `export`) to its end, w/o the comment before it; as served (e.g. w/ CRLF) */
    text: string;
    /** all the top-level import statements of the file, as written, joined by "\n"; "" if none. 1 string per file, shared by its marked functions */
    imports: string;
}

/** `undefined` if not marked w/ `@keepSource` (or not transpiled by our SW) */
export declare function sourceOf(fn: Function): KeptSource | undefined;

export declare function keepSourceSuffix(original: string, url: string, parse: (src: string, options: object) => Promise<any>, tsx: boolean): Promise<string>;
