// Dummy TAD annotations, common to all the packages of this repo. No behavior: they only mark the code for the featurebook
// generator (`generate-featurebook-ts`). `@Scenario` is a legacy decorator => `experimentalDecorators` in the tsconfig of the users

export function Scenario(_target: object, _key: string | symbol, _descriptor?: PropertyDescriptor) { }

export function testedBy<_Test>() { }
