// "@keepSource": the original source (TS / TSX, w/ comments) of top-level functions and classes stays available at
// runtime, e.g. to show the code of an example next to its rendering. `fn.toString()` can't do this: it returns the code
// that runs, i.e. after transpiling.
//
// Marking:
// - a file: the directive `"@keepSource";` at its top => all its top-level functions / classes, and their methods;
// - a function / class: a comment before it that contains `@keepSource`, e.g. `/** @keepSource */`;
// - a method of a top-level class: idem. The class and its methods are marked independently: `sourceOf(X)` => the whole
//   class; `sourceOf(X.prototype.m)`, `sourceOf(X.staticM)` => the method. Not: constructor, getters / setters, #private,
//   arrow function properties (created per instance).
//
// When transpiling (serviceWorker.js), `keepSourceSuffix()` returns code to append to the module; it attaches
// `{ url, line, text, imports }` to each marked function / class / method. Read it w/ `sourceOf(fn)`. `imports` (the
// file's import statements): 1 string per module, shared by all its marked functions (not repeated in the generated code).
//
// No dependency on SWC here (its `parse()` is passed in) => the page can import `sourceOf()` w/o loading SWC.

export const KEEP_SOURCE = "@keepSource";

/** The property (non enumerable) holding `KeptSource` on functions. Prefer `sourceOf()` */
export const SOURCE_KEY = "__famiprog_keepSource";

/** In the generated code: the module-level const holding `KeptSource.imports` */
const IMPORTS_VAR = "__famiprog_keepSource_imports";

/**
 * @typedef {{ url: string; line: number; text: string; imports: string }} KeptSource
 *   `line`: 1-based, in the original file; `text`: from the declaration (incl. `export`) to its end, w/o the comment before it;
 *   `imports`: all the top-level import statements of the file, as written, joined by "\n"; "" if none
 */

/**
 * @param {Function} fn  e.g. a React component
 * @returns {KeptSource | undefined}  `undefined` if not marked (or not transpiled by our SW)
 */
export function sourceOf(fn) {
    return fn?.[SOURCE_KEY];
}

/**
 * @param {string} original  TS / TSX source
 * @param {string} url  of the original file
 * @param {(src: string, options: object) => Promise<any>} parse  SWC's `parse()`
 * @param {boolean} tsx
 * @returns {Promise<string>}  JS to append to the transpiled module; "" if nothing is marked
 */
export async function keepSourceSuffix(original, url, parse, tsx) {
    if (!original.includes(KEEP_SOURCE)) {
        return ""; // fast path: most files
    }
    // SWC spans: 1-based byte offsets (UTF-8), w/ a base that grows w/ each parse() / transform() call, and that points to
    // the 1st token (not to the file start, if it begins w/ comments). The ";" prefix gives an empty statement at a known
    // offset (0) => the base
    const ast = await parse(";" + original, { syntax: "typescript", tsx, comments: false });
    const [prefix, ...items] = ast.body;
    const base = prefix.span.start + 1; // + 1: the ";"
    const bytes = new TextEncoder().encode(original);
    const decoder = new TextDecoder();
    const textOf = (start, end) => decoder.decode(bytes.subarray(start, end));

    let wholeFile = false;
    for (const item of items) {
        if (item.type !== "ExpressionStatement" || item.expression.type !== "StringLiteral") break; // end of the directives
        if (item.expression.value === KEEP_SOURCE) wholeFile = true;
    }

    let suffix = "";
    /** @param {string} target  JS expression of the function, e.g. `X`, `X.prototype["m"]` */
    const keep = (target, span) => {
        const start = span.start - base;
        /** @type {KeptSource} */
        const source = { url, line: lineAt(bytes, start), text: textOf(start, span.end - base) };
        // `imports`: the shared const, not a copy per function
        const value = JSON.stringify(source).slice(0, -1) + `, "imports": ${IMPORTS_VAR}}`;
        suffix += `Object.defineProperty(${target}, ${JSON.stringify(SOURCE_KEY)}, { value: ${value} });\n`;
    };
    /** Between 2 top-level items, or 2 class members: only whitespace and comments => the marker is in a comment */
    const markedBetween = (previousEnd, span) => wholeFile || textOf(previousEnd - base, span.start - base).includes(KEEP_SOURCE);

    let previousEnd = base;
    for (const item of items) {
        const marked = markedBetween(previousEnd, item.span);
        previousEnd = item.span.end;
        for (const { name, cls } of declarations(item)) {
            if (marked) keep(name, item.span);
            if (cls) keepMethods(name, cls);
        }
    }

    /** Methods marked individually (or `wholeFile`); independent from the marking of the class */
    function keepMethods(className, cls) {
        let previousEnd = cls.span.start; // the 1st gap: also "class X extends Y {"; no marker there in practice
        for (const member of cls.body) {
            const marked = markedBetween(previousEnd, member.span);
            previousEnd = member.span.end;
            // only methods w/ a body (not: TS overload signatures, constructor, getters / setters, #private, properties)
            if (!marked || member.type !== "ClassMethod" || member.kind !== "method" || !member.function.body) continue;
            if (member.key.type !== "Identifier" && member.key.type !== "StringLiteral") continue; // e.g. [computed]
            keep(`${className}${member.isStatic ? "" : ".prototype"}[${JSON.stringify(member.key.value)}]`, member.span);
        }
    }

    if (!suffix) return "";
    const imports = items.filter(item => item.type === "ImportDeclaration")
        .map(item => textOf(item.span.start - base, item.span.end - base)).join("\n");
    return `\nconst ${IMPORTS_VAR} = ${JSON.stringify(imports)};\n` + suffix; // "\n": the transpiled code may not end w/ one
}

/**
 * The functions / classes declared by a top-level item; their names stay in the module scope after transpiling.
 * @returns {{ name: string; cls?: any }[]}  `cls`: the class node, for its methods
 */
function declarations(item) {
    const decl = item.type === "ExportDeclaration" ? item.declaration
        : item.type === "ExportDefaultDeclaration" ? item.decl // `export default function X() {}`: X is in scope
            : item;
    switch (decl.type) {
        case "FunctionDeclaration":
            return [{ name: decl.identifier.value }];
        case "ClassDeclaration":
            return [{ name: decl.identifier.value, cls: decl }];
        case "FunctionExpression":
        case "ClassExpression":
            // anonymous default export: no name to attach to
            return decl.identifier ? [{ name: decl.identifier.value, cls: decl.type === "ClassExpression" ? decl : undefined }] : [];
        case "VariableDeclaration":
            // `const X = () => ...`, `const X = function () {...}`, `const X = class {...}`
            return decl.declarations
                .filter(d => d.id.type === "Identifier" && ["ArrowFunctionExpression", "FunctionExpression", "ClassExpression"].includes(d.init?.type))
                .map(d => ({ name: d.id.value, cls: d.init.type === "ClassExpression" ? d.init : undefined }));
        default:
            return [];
    }
}

/** 1-based line of a byte offset */
function lineAt(bytes, offset) {
    let line = 1;
    for (let i = 0; i < offset; i++) if (bytes[i] === 10) line++;
    return line;
}
