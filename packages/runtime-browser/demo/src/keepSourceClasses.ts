// Classes and methods marked individually w/ `@keepSource` (`hello.ts`: a whole file). Read by test/SW_ServiceWorker.test.ts

// Class level => the source of the class; not of its methods
// @keepSource
export class MarkedClass {
    notMarked(): number {
        return 1;
    }
}

export class ClassWithMarkedMethods {
    /**
     * A multiline comment.
     *
     * @keepSource
     */
    marked(): string {
        return "marked";
    }

    // @keepSource
    static staticMarked(): string {
        return "static";
    }

    notMarked(): number {
        return 2;
    }

    // @keepSource => ignored: a getter
    get value(): number {
        return 3;
    }
}
