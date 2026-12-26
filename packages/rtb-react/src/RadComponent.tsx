import React, { ComponentProps, JSX, type JSXElementConstructor, type ReactElement } from "react";
import { proxy, ref, useSnapshot } from "valtio";

/** A subclass of `RadComponent`, w/o constructor args; e.g. a screen */
export type RadComponentClass = new () => RadComponent<any>;

export class RadComponent<P extends object = object> {

    static nextKey = 1;
    static appRootComponent = new RadComponent<ComponentProps<"div">>().init("div");

    key!: string;
    reactElement!: ReactElement;
    propsValtio!: P & { hidden?: boolean };

    wrapReactComponent(ReactComponent: React.ElementType) {
        this.propsValtio = proxy<P>({} as P);
        this.key = String(RadComponent.nextKey++);
        this.reactElement = <Hoc key={this.key} propsValtio={this.propsValtio} />;

        function Hoc({ propsValtio, ...rest }: { propsValtio: P }) {
            const snap = useSnapshot(propsValtio) as object;
            // rest for the case e.g. of <Menu><Menu.Target><Button />...
            // this will inject in <Button /> a click handler to open the menu. We want this to arrive in
            // the actual component; otherwise: the popup doesn't open
            return !(snap as any).hidden && <ReactComponent {...snap} {...rest} />
        }
    }

    wrapJsxTree(reactElement: ReactElement, componentRefs: Record<string, any> = this) {
        let ReactComponent = reactElement.type;

        this.propsValtio = proxy<P>({} as P);
        this.key = String(RadComponent.nextKey++);
        this.reactElement = <Hoc key={this.key} propsValtio={this.propsValtio} />;

        function Hoc({ propsValtio, ...rest }: { propsValtio: P }) {
            const snap = useSnapshot(propsValtio) as object;
            // rest for the case e.g. of <Menu><Menu.Target><Button />...
            // this will inject in <Button /> a click handler to open the menu. We want this to arrive in
            // the actual component; otherwise: the popup doesn't open
            return !(snap as any).hidden && <ReactComponent {...snap} {...rest} />
        }

        this.convertReactElementsToRadComponents(this, reactElement, componentRefs);
    }

    init(reactComponent: string | React.ElementType): RadComponent<P>;
    init(reactElement: ReactElement): RadComponent<P>;
    init(reactComponentOrReactElement: JSX.ElementType | ReactElement) {
        let ReactComponent: JSX.ElementType;
        let reactElement: ReactElement | undefined;

        if ((reactComponentOrReactElement as ReactElement).type && (reactComponentOrReactElement as ReactElement).props) {
            reactElement = reactComponentOrReactElement as ReactElement;
            ReactComponent = reactElement.type;
        } else {
            ReactComponent = reactComponentOrReactElement as React.ElementType;
        }

        this.propsValtio = proxy<P>({} as P);
        this.key = String(RadComponent.nextKey++);
        this.reactElement = <Hoc key={this.key} propsValtio={this.propsValtio} />;

        function Hoc({ propsValtio, ...rest }: { propsValtio: P }) {
            const snap = useSnapshot(propsValtio) as object;
            // rest for the case e.g. of <Menu><Menu.Target><Button />...
            // this will inject in <Button /> a click handler to open the menu. We want this to arrive in
            // the actual component; otherwise: the popup doesn't open
            return !(snap as any).hidden && <ReactComponent {...snap} {...rest} />
        }

        if (reactElement) {
            this.convertReactElementsToRadComponents(this, reactElement, this);
        }

        return this;
    }

    static createPlaceholder<C extends React.ElementType>(ReactComponent: C) {
        type P = React.ComponentProps<C>;
        return {
            expectedElementType: ReactComponent
        } as unknown as RadComponent<P>;
    }

    /**
     * Syntactic sugar for adding `ref(child.reactElement)` to `propsValtio[prop]`. If the prop has a single value (e.g. a string or an
     * element), it's converted to an array first.
     */
    addChild(child: RadComponent<any>, prop = "children") {
        const props = this.propsValtio as Record<string, any>;
        const value = props[prop] ?? [];
        // a new array, not `push()`: an array that comes from JSX (e.g. text + elements) is frozen by React (in dev mode)
        props[prop] = [...(Array.isArray(value) ? value : [value]), ref(child.reactElement)];
    }

    clearChildren(prop = "children") {
        (this.propsValtio as Record<string, any>)[prop] = [];
    }

    protected isReactElement(maybeElement: any) {
        return typeof maybeElement === "object" && maybeElement.type && maybeElement.props;
    }

    protected isArrayOfReactElements(childrenElements: any) {
        return Array.isArray(childrenElements) && childrenElements.length > 0 && childrenElements[0].type && childrenElements[0].props;
    }

    protected convertReactElementsToRadComponents(comp: RadComponent, element: ReactElement<any>, componentRefs: Record<string, any>) {
        const propsValtioCasted = comp.propsValtio as Record<string, any>;

        let childrenElements: undefined | ReactElement<any, JSXElementConstructor<any>>[] = element.props["children"];
        if (this.isReactElement(childrenElements)) {
            childrenElements = [childrenElements as any];
        }
        if (!this.isArrayOfReactElements(childrenElements)) {
            childrenElements = undefined;
        }

        for (const prop in element.props) {
            const value = element.props[prop];
            if (prop === "children" && childrenElements) {
                continue;
            }
            if (prop === "data-compName") {
                if (!componentRefs[value]) {
                    throw new Error("Sanity check error. 'componentRefs' doesn't contain prop: " + value);
                } else if (componentRefs[value]["expectedElementType"] !== element.type) {
                    const message = `Santity check error. React component type mismatch in 'componentRefs.${value}'`;
                    console.error(message);
                    console.error("Expected:", componentRefs[value]["expectedElementType"]);
                    console.error("Actual:", element.type);
                    throw new Error(message + ". More info in console (probably lines just above)");
                }
                componentRefs[value] = comp;
                continue;
            }
            if (this.isReactElement(value)) {
                const child = value as ReactElement;
                const childComp = new RadComponent().init(child.type);
                this.convertReactElementsToRadComponents(childComp, child, componentRefs);
                propsValtioCasted[prop] = ref(childComp.reactElement);
                continue;
            } else if (this.isArrayOfReactElements(value)) {
                const childrenElements2 = value as ReactElement[];
                const childrenElements3 = [] as ReactElement[];
                for (const child of childrenElements2) {
                    const childComp = new RadComponent().init(child.type);
                    this.convertReactElementsToRadComponents(childComp, child, componentRefs);
                    childrenElements3.push(ref(childComp.reactElement));
                }
                // `ref()` on each element, not on the array; otherwise: `addChild(..., prop)` wouldn't re-render
                propsValtioCasted[prop] = childrenElements3;
                continue;
            }
            propsValtioCasted[prop] = value;
        }

        if (childrenElements) {
            for (const child of childrenElements) {
                const childComp = new RadComponent().init(child.type);
                this.convertReactElementsToRadComponents(childComp, child, componentRefs);
                comp.addChild(childComp);
            }
        }
    }
}