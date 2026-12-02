// What the game imports from '@wonderlandengine/api', for Node tests (see stub-loader.mjs).
export const MeshAttribute = { Position: 0, Tangent: 1, Normal: 2, TextureCoordinate: 3, Color: 4, JointId: 5, JointWeight: 6 };
export const MeshIndexType = { UnsignedByte: 1, UnsignedShort: 2, UnsignedInt: 4 };
export class Component { constructor(engine, object) { this.engine = engine; this.object = object; } }
export const Property = { object: () => ({ type: 'object' }), float: v => v, int: v => v, bool: v => v, string: v => v };
