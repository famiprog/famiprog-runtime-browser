// A `.ts` file (not `.tsx`), w/ types => the browser can run it only if transpiled. Imported by `App.tsx`.
// The directive below: the source of all the functions of this file is kept
"@keepSource";

export const DEFAULT_NAME = "world";

/** Logs the message too. */
export function hello(name: string): string {
    const message: string = `Hello ${name}!`;
    console.log(message);
    return message;
}

export const shout = (name: string): string => hello(name).toUpperCase();

export class Greeter {
    constructor(private readonly name: string) { }

    greet(): string {
        return hello(this.name);
    }

    static create(): Greeter {
        return new Greeter(DEFAULT_NAME);
    }

    // not kept: a getter
    get upperName(): string {
        return this.name.toUpperCase();
    }
}
