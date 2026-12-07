/** A `.ts` file (not `.tsx`), w/ types => the browser can run it only if transpiled. Imported by `App.tsx`. */
export function hello(name: string): string {
    const message: string = `Hello ${name}!`;
    console.log(message);
    return message;
}
