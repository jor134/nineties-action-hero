var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => {
  __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
  return value;
};

// node_modules/@wonderlandengine/api/dist/index.js
var __defProp2 = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __decorateClass = (decorators, target, key, kind) => {
  for (var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target, i = decorators.length - 1, decorator; i >= 0; i--)
    (decorator = decorators[i]) && (result = (kind ? decorator(target, key, result) : decorator(result)) || result);
  return kind && result && __defProp2(target, key, result), result;
};
var threads = () => (async (e) => {
  try {
    return typeof MessageChannel < "u" && new MessageChannel().port1.postMessage(new SharedArrayBuffer(1)), WebAssembly.validate(e);
  } catch {
    return false;
  }
})(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 5, 4, 1, 3, 1, 1, 10, 11, 1, 9, 0, 65, 0, 254, 16, 2, 0, 26, 11]));
var Type = ((Type2) => (Type2[Type2.Native = 0] = "Native", Type2[Type2.Bool = 1] = "Bool", Type2[Type2.Int = 2] = "Int", Type2[Type2.Float = 3] = "Float", Type2[Type2.String = 4] = "String", Type2[Type2.Enum = 5] = "Enum", Type2[Type2.Object = 6] = "Object", Type2[Type2.Mesh = 7] = "Mesh", Type2[Type2.Texture = 8] = "Texture", Type2[Type2.Material = 9] = "Material", Type2[Type2.Animation = 10] = "Animation", Type2[Type2.Skin = 11] = "Skin", Type2[Type2.Color = 12] = "Color", Type2[Type2.Vector2 = 13] = "Vector2", Type2[Type2.Vector3 = 14] = "Vector3", Type2[Type2.Vector4 = 15] = "Vector4", Type2[Type2.Array = 16] = "Array", Type2[Type2.Record = 17] = "Record", Type2[Type2.ParticleEffect = 18] = "ParticleEffect", Type2[Type2.AudioClip = 19] = "AudioClip", Type2[Type2.Count = 20] = "Count", Type2))(Type || {});
var DefaultPropertyCloner = class {
  clone(type, value) {
    switch (type) {
      case 12:
      case 13:
      case 14:
      case 15:
      case 16:
        return value.slice();
      case 17: {
        if (!value || !value.constructor)
          return value;
        let RecordClass = value.constructor, result = new RecordClass();
        for (let key in RecordClass.Properties) {
          let prop = RecordClass.Properties[key];
          result[key] = this.clone(prop.type, value[key]);
        }
        return result;
      }
      default:
        return value;
    }
  }
};
var defaultPropertyCloner = new DefaultPropertyCloner();
var Property = { bool(defaultValue = false) {
  return { type: 1, default: defaultValue };
}, int(defaultValue = 0) {
  return { type: 2, default: defaultValue };
}, float(defaultValue = 0) {
  return { type: 3, default: defaultValue };
}, string(defaultValue = "") {
  return { type: 4, default: defaultValue };
}, enum(values, defaultValue) {
  return { type: 5, values, default: defaultValue };
}, object(opts) {
  return { type: 6, default: null, required: opts?.required ?? false };
}, mesh(opts) {
  return { type: 7, default: null, required: opts?.required ?? false };
}, texture(opts) {
  return { type: 8, default: null, required: opts?.required ?? false };
}, material(opts) {
  return { type: 9, default: null, required: opts?.required ?? false };
}, animation(opts) {
  return { type: 10, default: null, required: opts?.required ?? false };
}, skin(opts) {
  return { type: 11, default: null, required: opts?.required ?? false };
}, particleEffect(opts) {
  return { type: 18, default: null, required: opts?.required ?? false };
}, audioClip(opts) {
  return { type: 19, default: null, required: opts?.required ?? false };
}, color(r = 0, g = 0, b = 0, a = 1) {
  return { type: 12, default: new Float32Array([r, g, b, a]) };
}, vector2(x = 0, y = 0) {
  return { type: 13, default: new Float32Array([x, y]) };
}, vector3(x = 0, y = 0, z = 0) {
  return { type: 14, default: new Float32Array([x, y, z]) };
}, vector4(x = 0, y = 0, z = 0, w = 0) {
  return { type: 15, default: new Float32Array([x, y, z, w]) };
}, record(definition) {
  return { type: 17, record: definition, default: definition ? new definition() : void 0 };
}, array(element) {
  return { type: 16, element, default: [] };
} };
function propertyDecorator(data) {
  return function(target, propertyKey) {
    let ctor = target.constructor;
    ctor.Properties = ctor.hasOwnProperty("Properties") ? ctor.Properties : {}, ctor.Properties[propertyKey] = data;
  };
}
function enumerable() {
  return function(_, __, descriptor) {
    descriptor.enumerable = true;
  };
}
function nativeProperty() {
  return function(target, propertyKey, descriptor) {
    enumerable()(target, propertyKey, descriptor), propertyDecorator({ type: 0 })(target, propertyKey);
  };
}
var property = {};
for (let name in Property)
  property[name] = (...args) => {
    let functor = Property[name];
    return propertyDecorator(functor(...args));
  };
function isString(value) {
  return value === "" ? true : value && (typeof value == "string" || value.constructor === String);
}
function isNumber(value) {
  return value == null ? false : typeof value == "number" || value.constructor === Number;
}
function isImageLike(value) {
  return value instanceof HTMLImageElement || value instanceof HTMLVideoElement || value instanceof HTMLCanvasElement;
}
var Emitter = class {
  _listeners = [];
  _notifying = false;
  _transactions = [];
  add(listener, opts = {}) {
    let { once = false, id = void 0 } = opts, data = { id, once, callback: listener };
    return this._notifying ? (this._transactions.push({ type: 1, data }), this) : (this._listeners.push(data), this);
  }
  push(...listeners) {
    for (let cb of listeners)
      this.add(cb);
    return this;
  }
  once(listener) {
    return this.add(listener, { once: true });
  }
  remove(listener) {
    if (this._notifying)
      return this._transactions.push({ type: 2, data: listener }), this;
    let listeners = this._listeners;
    for (let i = 0; i < listeners.length; ++i) {
      let target = listeners[i];
      (target.callback === listener || target.id === listener) && listeners.splice(i--, 1);
    }
    return this;
  }
  has(listener) {
    let listeners = this._listeners;
    for (let i = 0; i < listeners.length; ++i) {
      let target = listeners[i];
      if (target.callback === listener || target.id === listener)
        return true;
    }
    return false;
  }
  notify(...data) {
    let listeners = this._listeners;
    this._notifying = true;
    for (let i = 0; i < listeners.length; ++i) {
      let listener = listeners[i];
      listener.once && listeners.splice(i--, 1);
      try {
        listener.callback(...data);
      } catch (e) {
        console.error(e);
      }
    }
    this._notifying = false, this._flushTransactions();
  }
  notifyUnsafe(...data) {
    let listeners = this._listeners;
    for (let i = 0; i < listeners.length; ++i) {
      let listener = listeners[i];
      listener.once && listeners.splice(i--, 1), listener.callback(...data);
    }
    this._flushTransactions();
  }
  promise() {
    return new Promise((res, _) => {
      this.once((...args) => {
        args.length > 1 ? res(args) : res(args[0]);
      });
    });
  }
  get listenerCount() {
    return this._listeners.length;
  }
  get isEmpty() {
    return this.listenerCount === 0;
  }
  _flushTransactions() {
    let listeners = this._listeners;
    for (let transaction of this._transactions)
      transaction.type === 1 ? listeners.push(transaction.data) : this.remove(transaction.data);
    this._transactions.length = 0;
  }
};
var RetainEmitterUndefined = {};
var RetainEmitter = class extends Emitter {
  _event = RetainEmitterUndefined;
  _reset;
  add(listener, opts) {
    let immediate = opts?.immediate ?? true;
    return this._event !== RetainEmitterUndefined && immediate && listener(...this._event), super.add(listener, opts), this;
  }
  once(listener, immediate) {
    return this.add(listener, { once: true, immediate });
  }
  notify(...data) {
    this._event = data, super.notify(...data);
  }
  notifyUnsafe(...data) {
    this._event = data, super.notifyUnsafe(...data);
  }
  reset() {
    return this._event = RetainEmitterUndefined, this;
  }
  get data() {
    return this.isDataRetained ? this._event : void 0;
  }
  get isDataRetained() {
    return this._event !== RetainEmitterUndefined;
  }
};
var ResourceType = ((ResourceType2) => (ResourceType2[ResourceType2.None = 0] = "None", ResourceType2[ResourceType2.Material = 1] = "Material", ResourceType2[ResourceType2.Mesh = 2] = "Mesh", ResourceType2[ResourceType2.Image = 3] = "Image", ResourceType2[ResourceType2.MorphTarget = 4] = "MorphTarget", ResourceType2[ResourceType2.Font = 5] = "Font", ResourceType2[ResourceType2.ParticleEffect = 6] = "ParticleEffect", ResourceType2[ResourceType2.ProbeVolumeScenario = 7] = "ProbeVolumeScenario", ResourceType2[ResourceType2.AudioClip = 8] = "AudioClip", ResourceType2[ResourceType2.Pipeline = 9] = "Pipeline", ResourceType2[ResourceType2.Count = 10] = "Count", ResourceType2))(ResourceType || {});
function createDestroyedProxy(host, type) {
  return new Proxy({}, { get(_, param) {
    if (param === "isDestroyed")
      return true;
    throw new Error(`Cannot read '${param}' of destroyed '${type.name}' resource from ${host}`);
  }, set(_, param) {
    throw new Error(`Cannot write '${param}' of destroyed '${type.name}' resource from ${host}`);
  } });
}
var Resource = class {
  static getResourceType() {
    return null;
  }
  _index = -1;
  _id = -1;
  _engine;
  constructor(engine2, index) {
    this._engine = engine2, this._index = index, this._id = index;
  }
  get engine() {
    return this._engine;
  }
  get index() {
    return this._index;
  }
  get origin() {
    let type = this.constructor.getResourceType();
    if (type === null)
      return null;
    let index = this.engine.wasm._wl_resource_originScene(type, this._index);
    return index >= 0 ? this.engine._scenes[index] : null;
  }
  equals(other) {
    return other ? this._index === other._index : false;
  }
  get isDestroyed() {
    return this._index <= 0;
  }
};
var SceneResource = class _SceneResource {
  static _pack(scene, index) {
    return scene << 22 | index;
  }
  static _unpackSceneIndex(packed) {
    return packed >> 22;
  }
  static _unpackId(packed) {
    return packed & 4194303;
  }
  _index = -1;
  _id = -1;
  _scene;
  constructor(scene, index) {
    this._scene = scene, this._index = index, this._id = _SceneResource._pack(scene._index, index);
  }
  equals(other) {
    return other ? this._id === other._id : false;
  }
  get scene() {
    return this._scene;
  }
  get engine() {
    return this._scene.engine;
  }
  get index() {
    return this._index;
  }
  get isDestroyed() {
    return this._id <= 0;
  }
};
var ResourceManager = class {
  _host;
  _cache = [];
  _template;
  _destructor = null;
  _engine;
  constructor(host, Class) {
    this._host = host, this._template = Class, this._engine = host.engine ?? host;
  }
  wrap(index) {
    return index <= 0 ? null : this._cache[index] ?? (this._cache[index] = new this._template(this._host, index));
  }
  loadedFromScene(prefab) {
    let type = this._resourceType;
    if (type === null)
      return [];
    let result = [], wasm = this.engine.wasm, count = wasm._wl_resource_count(type);
    for (let i = 1; i < count; ++i) {
      if (wasm._wl_resource_destroyed(type, i))
        continue;
      let resource = this.wrap(i);
      resource.origin === prefab && result.push(resource);
    }
    return result;
  }
  all() {
    let type = this._resourceType;
    if (type === null)
      return [];
    let wasm = this.engine.wasm, count = wasm._wl_resource_count(type), result = [];
    for (let i = 1; i < count; ++i)
      wasm._wl_resource_destroyed(type, i) || result.push(this.wrap(i));
    return result;
  }
  get(index) {
    return this._cache[index] ?? null;
  }
  get allocatedCount() {
    return this._cache.length;
  }
  get count() {
    let count = 0;
    for (let res of this._cache)
      res && res.index >= 0 && ++count;
    return count;
  }
  get engine() {
    return this._engine;
  }
  get _resourceType() {
    let ResourceClass = this._template;
    return ResourceClass.getResourceType ? ResourceClass.getResourceType() : null;
  }
  _destroy(instance) {
    let index = instance.index;
    instance._index = -1, instance._id = -1, this._cache[index] = null, this.engine.erasePrototypeOnDestroy && (this._destructor || (this._destructor = createDestroyedProxy(this._host, this._template)), Object.setPrototypeOf(instance, this._destructor));
  }
  _clear() {
    if (this.engine.erasePrototypeOnDestroy) {
      for (let i = 0; i < this._cache.length; ++i) {
        let instance = this._cache[i];
        instance && this._destroy(instance);
      }
      this._cache.length = 0;
    }
  }
};
var CBORType = ((CBORType2) => (CBORType2[CBORType2.Array = 0] = "Array", CBORType2[CBORType2.Record = 1] = "Record", CBORType2[CBORType2.Constant = 2] = "Constant", CBORType2[CBORType2.Native = 3] = "Native", CBORType2))(CBORType || {});
function getType(typeInfo) {
  let majorType = typeInfo >> 5, additionalInformation = typeInfo & 31;
  switch (majorType) {
    case 4:
      return 0;
    case 5:
      return 1;
    case 7:
      return 2;
  }
  return 3;
}
function isUndefined(type, length) {
  return type === 2 && length === 23;
}
var CBORReader = class {
  dataView;
  data;
  offset;
  tagger = (_, value) => value;
  dictionary = "object";
  constructor(data) {
    this.dataView = new DataView(data.buffer, data.byteOffset, data.byteLength), this.data = data, this.offset = 0;
  }
  readTypeInfo() {
    return this.readUint8();
  }
  readArrayLength(typeInfo) {
    let majorType = typeInfo >> 5, additionalInformation = typeInfo & 31, length = this.readLength(additionalInformation);
    if (length < 0 && (majorType < 2 || 6 < majorType))
      throw new Error("CBORError: Invalid length");
    return length;
  }
  readItem(typeInfo, inputLen = null) {
    let majorType = typeInfo >> 5, additionalInformation = typeInfo & 31, i;
    if (majorType === 7)
      switch (additionalInformation) {
        case 25:
          return this.readFloat16();
        case 26:
          return this.readFloat32();
        case 27:
          return this.readFloat64();
      }
    let length = inputLen === null ? this.readLength(additionalInformation) : inputLen;
    if (length < 0 && (majorType < 2 || 6 < majorType))
      throw new Error("CBORError: Invalid length");
    switch (majorType) {
      case 0:
        return length;
      case 1:
        return typeof length == "number" ? -1 - length : -1n - length;
      case 2: {
        if (length < 0) {
          let elements = [], fullArrayLength = 0;
          for (; (length = this.readIndefiniteStringLength(majorType)) >= 0; )
            fullArrayLength += length, elements.push(this.readArrayBuffer(length));
          let fullArray = new Uint8Array(fullArrayLength), fullArrayOffset = 0;
          for (i = 0; i < elements.length; ++i)
            fullArray.set(elements[i], fullArrayOffset), fullArrayOffset += elements[i].length;
          return fullArray;
        }
        return this.readArrayBuffer(length).slice();
      }
      case 3: {
        let utf16data = [];
        if (length < 0)
          for (; (length = this.readIndefiniteStringLength(majorType)) >= 0; )
            this.appendUtf16Data(utf16data, length);
        else
          this.appendUtf16Data(utf16data, length);
        let string = "", DECODE_CHUNK_SIZE = 8192;
        for (i = 0; i < utf16data.length; i += DECODE_CHUNK_SIZE)
          string += String.fromCharCode.apply(null, utf16data.slice(i, i + DECODE_CHUNK_SIZE));
        return string;
      }
      case 4: {
        let retArray;
        if (length < 0)
          for (retArray = []; !this.readBreak(); )
            retArray.push(this.decodeItem());
        else
          for (retArray = new Array(length), i = 0; i < length; ++i)
            retArray[i] = this.decodeItem();
        return retArray;
      }
      case 5: {
        if (this.dictionary === "map") {
          let retMap = /* @__PURE__ */ new Map();
          for (i = 0; i < length || length < 0 && !this.readBreak(); ++i) {
            let key = this.decodeItem();
            if (retMap.has(key))
              throw new Error("CBORError: Duplicate key encountered");
            retMap.set(key, this.decodeItem());
          }
          return retMap;
        }
        let retObject = {};
        for (i = 0; i < length || length < 0 && !this.readBreak(); ++i) {
          let key = this.decodeItem();
          if (Object.prototype.hasOwnProperty.call(retObject, key))
            throw new Error("CBORError: Duplicate key encountered");
          retObject[key] = this.decodeItem();
        }
        return retObject;
      }
      case 6: {
        let value = this.decodeItem(), tag = length;
        if (value instanceof Uint8Array)
          switch (tag) {
            case 2:
            case 3:
              let num = value.reduce((acc, n) => (acc << 8n) + BigInt(n), 0n);
              return tag == 3 && (num = -1n - num), num;
            case 64:
              return value;
            case 72:
              return new Int8Array(value.buffer);
            case 69:
              return new Uint16Array(value.buffer);
            case 77:
              return new Int16Array(value.buffer);
            case 70:
              return new Uint32Array(value.buffer);
            case 78:
              return new Int32Array(value.buffer);
            case 71:
              return new BigUint64Array(value.buffer);
            case 79:
              return new BigInt64Array(value.buffer);
            case 85:
              return new Float32Array(value.buffer);
            case 86:
              return new Float64Array(value.buffer);
          }
        return this.tagger(tag, value);
      }
      case 7:
        switch (length) {
          case 20:
            return false;
          case 21:
            return true;
          case 22:
            return null;
          case 23:
            return;
          default:
            return length;
        }
    }
  }
  decodeItem() {
    let initialByte = this.readUint8();
    return this.readItem(initialByte);
  }
  readArrayBuffer(length) {
    return this.commitRead(length, this.data.subarray(this.offset, this.offset + length));
  }
  readFloat16() {
    let POW_2_24 = 5960464477539063e-23, tempArrayBuffer = new ArrayBuffer(4), tempDataView = new DataView(tempArrayBuffer), value = this.readUint16(), sign = value & 32768, exponent = value & 31744, fraction = value & 1023;
    if (exponent === 31744)
      exponent = 261120;
    else if (exponent !== 0)
      exponent += 114688;
    else if (fraction !== 0)
      return (sign ? -1 : 1) * fraction * POW_2_24;
    return tempDataView.setUint32(0, sign << 16 | exponent << 13 | fraction << 13), tempDataView.getFloat32(0);
  }
  readFloat32() {
    return this.commitRead(4, this.dataView.getFloat32(this.offset));
  }
  readFloat64() {
    return this.commitRead(8, this.dataView.getFloat64(this.offset));
  }
  readUint8() {
    return this.commitRead(1, this.data[this.offset]);
  }
  readUint16() {
    return this.commitRead(2, this.dataView.getUint16(this.offset));
  }
  readUint32() {
    return this.commitRead(4, this.dataView.getUint32(this.offset));
  }
  readUint64() {
    return this.commitRead(8, this.dataView.getBigUint64(this.offset));
  }
  readBreak() {
    return this.data[this.offset] !== 255 ? false : (this.offset += 1, true);
  }
  readLength(additionalInformation) {
    if (additionalInformation < 24)
      return additionalInformation;
    if (additionalInformation === 24)
      return this.readUint8();
    if (additionalInformation === 25)
      return this.readUint16();
    if (additionalInformation === 26)
      return this.readUint32();
    if (additionalInformation === 27) {
      let integer = this.readUint64();
      return integer <= Number.MAX_SAFE_INTEGER ? Number(integer) : integer;
    }
    if (additionalInformation === 31)
      return -1;
    throw new Error("CBORError: Invalid length encoding");
  }
  readIndefiniteStringLength(majorType) {
    let initialByte = this.readUint8();
    if (initialByte === 255)
      return -1;
    let length = this.readLength(initialByte & 31);
    if (length < 0 || initialByte >> 5 !== majorType)
      throw new Error("CBORError: Invalid indefinite length element");
    return Number(length);
  }
  appendUtf16Data(utf16data, length) {
    for (let i = 0; i < length; ++i) {
      let value = this.readUint8();
      value & 128 && (value < 224 ? (value = (value & 31) << 6 | this.readUint8() & 63, length -= 1) : value < 240 ? (value = (value & 15) << 12 | (this.readUint8() & 63) << 6 | this.readUint8() & 63, length -= 2) : (value = (value & 7) << 18 | (this.readUint8() & 63) << 12 | (this.readUint8() & 63) << 6 | this.readUint8() & 63, length -= 3)), value < 65536 ? utf16data.push(value) : (value -= 65536, utf16data.push(55296 | value >> 10), utf16data.push(56320 | value & 1023));
    }
  }
  commitRead(length, value) {
    return this.offset += length, value;
  }
};
function createDestroyedProxy2(type) {
  return new Proxy({}, { get(_, param) {
    if (param === "isDestroyed")
      return true;
    throw new Error(`Cannot read '${param}' of destroyed ${type}`);
  }, set(_, param) {
    throw new Error(`Cannot write '${param}' of destroyed ${type}`);
  } });
}
var DestroyedComponentInstance = createDestroyedProxy2("component");
var ComponentManagers = class {
  animation = -1;
  collision = -1;
  js = -1;
  physx = -1;
  view = -1;
  _cache = [];
  _constructors;
  _nativeManagers = /* @__PURE__ */ new Map();
  _scene;
  constructor(scene) {
    this._scene = scene;
    let wasm = this._scene.engine.wasm, native = [AnimationComponent, CollisionComponent, InputComponent, LightComponent, MeshComponent, PhysXComponent, TextComponent, ViewComponent, ParticleEffectComponent];
    this._cache = new Array(native.length), this._constructors = new Array(native.length);
    for (let Class of native) {
      let ptr2 = wasm.tempUTF8(Class.TypeName), manager = wasm._wl_scene_get_component_manager_index(scene._index, ptr2);
      this._constructors[manager] = Class, this._cache[manager] = [], this._nativeManagers.set(Class.TypeName, manager);
    }
    this.animation = this._nativeManagers.get(AnimationComponent.TypeName), this.collision = this._nativeManagers.get(CollisionComponent.TypeName), this.physx = this._nativeManagers.get(PhysXComponent.TypeName), this.view = this._nativeManagers.get(ViewComponent.TypeName);
    let ptr = wasm.tempUTF8("js");
    this.js = wasm._wl_scene_get_component_manager_index(scene._index, ptr), this._cache[this.js] = [];
  }
  createJs(index, id, type, object) {
    let ctor = this._scene.engine.wasm._componentTypes[type];
    if (!ctor)
      throw new Error(`Type index ${type} isn't registered`);
    let log = this._scene.engine.log, component = null;
    try {
      component = new ctor(this._scene, this.js, id);
    } catch (e) {
      log.error(2, `Exception during instantiation of component ${ctor.TypeName}`), log.error(2, e), component = new BrokenComponent(this._scene);
    }
    component._object = this._scene.wrap(object);
    try {
      component.resetProperties();
    } catch (e) {
      log.error(2, `Exception during ${component.type} resetProperties() on object ${component.object.name}`), log.error(2, e);
    }
    return this._scene._jsComponents[index] = component, this._cache[this.js][id] = component, component;
  }
  components(type, active) {
    return this.componentsFromTypename(type.TypeName, active);
  }
  componentsFromTypename(typename, active) {
    let wasm = this._scene.engine.wasm, manager = this.getNativeManager(typename) ?? this.js, subTypeIndex = manager === this.js ? wasm._componentTypeIndices[typename] ?? 0 : 0, maxRead = wasm._tempMemSize / 4, components = [], read = 0, offset = 0;
    for (; read = wasm._wl_scene_get_components(this._scene._index, manager, subTypeIndex, active, offset, maxRead, wasm._tempMem); ) {
      for (let i = 0; i < read; ++i) {
        let id = wasm._tempMemUint32[i];
        components.push(this.wrapAny(manager, id));
      }
      offset += maxRead;
    }
    return components;
  }
  componentAt(type, index) {
    let wasm = this._scene.engine.wasm, manager = this.getNativeManager(type.TypeName), id = wasm._wl_scene_get_component(this._scene._index, manager, index);
    return this.wrapAny(manager, id);
  }
  get(manager, id) {
    return this._cache[manager][id] ?? null;
  }
  wrapAnimation(id) {
    return this.wrapNative(this.animation, id);
  }
  wrapCollision(id) {
    return this.wrapNative(this.collision, id);
  }
  wrapView(id) {
    return this.wrapNative(this.view, id);
  }
  wrapPhysx(id) {
    return this.wrapNative(this.physx, id);
  }
  wrapNative(manager, id) {
    if (id < 0)
      return null;
    let cache = this._cache[manager];
    if (cache[id])
      return cache[id];
    let scene = this._scene, Class = this._constructors[manager], component = new Class(scene, manager, id);
    return cache[id] = component, component;
  }
  wrapAny(manager, id) {
    if (id < 0)
      return null;
    if (manager === this.js) {
      let found = this._cache[this.js][id];
      if (!found)
        throw new Error("JS components must always be cached");
      return found.constructor !== BrokenComponent ? found : null;
    }
    return this.wrapNative(manager, id);
  }
  getNativeManager(name) {
    let manager = this._nativeManagers.get(name);
    return manager !== void 0 ? manager : null;
  }
  destroy(instance) {
    let localId = instance._localId, manager = instance._manager;
    instance._id = -1, instance._localId = -1, instance._manager = -1, this._scene.engine.erasePrototypeOnDestroy && instance && Object.setPrototypeOf(instance, DestroyedComponentInstance), this._cache[manager][localId] = null;
  }
  get managersCount() {
    return this._scene.engine.wasm._wl_scene_get_component_manager_count(this._scene._index);
  }
};
function resetComponentProperties(record) {
  let properties = record.constructor.Properties;
  if (properties)
    for (let name in properties) {
      let property2 = properties[name], cloner = property2.cloner ?? defaultPropertyCloner;
      record[name] = cloner.clone(property2.type, property2.default);
    }
}
function setupComponentClass(ctor) {
  inheritProperties(ctor);
  for (let name in ctor.Properties) {
    let prop = ctor.Properties[name], record = null;
    switch (prop.type) {
      case 17:
        record = prop.record;
        break;
      case 16:
        record = prop.element?.record;
        break;
      default:
        break;
    }
    record && !record._propertyOrder && setupComponentClass(record);
  }
  _setupDefaults(ctor), _setPropertyOrder(ctor);
}
var ComponentPropertyDecoder = class {
  scene;
  offsets;
  constructor(scene, offsets) {
    this.scene = scene, this.offsets = offsets;
  }
  decode(cbor, component) {
    let ctor = component.constructor;
    ctor._propertyOrder || setupComponentClass(ctor);
    let typeInfo = cbor.readTypeInfo();
    if (ctor === BrokenComponent)
      return cbor.readItem(typeInfo);
    if (getType(typeInfo) !== 0)
      return this._error(`${component} parameters not encoded as an array.`), cbor.readItem(typeInfo);
    let paramNames = ctor._propertyOrder, count = cbor.readArrayLength(typeInfo);
    if (count !== paramNames.length)
      return this._error(`${component} has ${count} parameters encoded, but expected ${paramNames.length}`), cbor.readItem(typeInfo, count);
    for (let j = 0; j < count; ++j) {
      let name = paramNames[j], property2 = ctor.Properties[name];
      component[name] = this.decodeProperty(cbor, name, property2);
    }
  }
  decodeProperty(cbor, name, property2) {
    let typeInfo = cbor.readTypeInfo();
    if (property2.type === 17)
      return this.decodeRecordProperty(cbor, name, property2, typeInfo);
    if (property2.type === 16)
      return this.decodeArrayProperty(cbor, name, property2, typeInfo);
    let value = cbor.readItem(typeInfo);
    if (value === void 0)
      return value = (property2.cloner ?? defaultPropertyCloner).clone(property2.type, property2.default), value;
    typeof value == "number" && (value += this.offsets[property2.type]);
    let engine2 = this.scene.engine;
    switch (property2.type) {
      case 1:
      case 2:
      case 3:
      case 4:
      case 5:
      case 13:
      case 14:
      case 15:
        return value;
      case 6: {
        let wasm = engine2.wasm;
        return value ? this.scene.wrap(wasm._wl_object_id(this.scene._index, value)) : null;
      }
      case 7:
        return engine2.meshes.wrap(value);
      case 8:
        return engine2.textures.wrap(value);
      case 9:
        return engine2.materials.wrap(value);
      case 18:
        return engine2.particleEffects.wrap(value);
      case 10:
        return this.scene.animations.wrap(value);
      case 11:
        return this.scene.skins.wrap(value);
      case 12: {
        let max = (1 << value.BYTES_PER_ELEMENT * 8) - 1;
        return Float32Array.from(value, (f, _) => f / max);
      }
      case 19:
        return engine2.audioClips.wrap(value);
    }
  }
  decodeRecordProperty(cbor, name, property2, typeInfo) {
    let cborType = getType(typeInfo);
    if (cborType !== 0 && cborType !== 2)
      return this._error(`Record parameter '${name}' not serialized as an array`), cbor.readItem(typeInfo), null;
    let record = property2.record;
    if (!record)
      return this._error(`Record parameter '${name}' .record is undefined`), cbor.readItem(typeInfo), null;
    record._propertyOrder || setupComponentClass(record);
    let propertyOrder = record._propertyOrder, count = cbor.readArrayLength(typeInfo);
    if (isUndefined(cborType, count))
      return (property2.cloner ?? defaultPropertyCloner).clone(property2.type, property2.default);
    let result = new record();
    if (count !== propertyOrder.length) {
      let propsCount = propertyOrder.length;
      return this._error(`Record parameter ${name} has ${count} sub-parameters encoded, but expected ${propsCount}`), cbor.readItem(typeInfo, count), result;
    }
    let order = record._propertyOrder;
    for (let i = 0; i < order.length; ++i) {
      let key = order[i], prop = record.Properties[key];
      result[key] = this.decodeProperty(cbor, key, prop);
    }
    return result;
  }
  decodeArrayProperty(cbor, name, property2, typeInfo) {
    let log = this.scene.engine.log, cborType = getType(typeInfo);
    if (cborType !== 0 && cborType !== 2)
      return this._error(`Array parameter '${name}' not serialized as an array`), cbor.readItem(typeInfo), [];
    if (!property2.element)
      return this._error(`Array parameter '${name}' .element property is undefined`), cbor.readItem(typeInfo), [];
    let count = cbor.readArrayLength(typeInfo);
    if (isUndefined(cborType, count))
      return [];
    let result = new Array(count);
    for (let i = 0; i < count; ++i)
      result[i] = this.decodeProperty(cbor, name, property2.element);
    return result;
  }
  _error(msg) {
    this.scene.engine.log.error(0, msg);
  }
};
var ComponentDefaults = /* @__PURE__ */ new Map();
for (let generator of Object.values(Property)) {
  let prop = generator(void 0);
  ComponentDefaults.set(prop.type, prop.default);
}
function _setupDefaults(ctor) {
  for (let name in ctor.Properties) {
    let p = ctor.Properties[name];
    if (p.type === 5)
      p.values?.length ? (typeof p.default != "number" && (p.default = p.values.indexOf(p.default)), (p.default < 0 || p.default >= p.values.length) && (p.default = 0)) : p.default = void 0;
    else if ((p.type === 12 || p.type === 13 || p.type === 14 || p.type === 15) && Array.isArray(p.default))
      p.default = Float32Array.from(p.default);
    else if (p.type === 17 && p.record)
      p.default = new p.record(), resetComponentProperties(p.default);
    else if (p.default === void 0) {
      let cloner = p.cloner ?? defaultPropertyCloner;
      p.default = cloner.clone(p.type, ComponentDefaults.get(p.type));
    }
    ctor.prototype[name] = p.default;
  }
}
function _setPropertyOrder(ctor) {
  ctor._propertyOrder = ctor.hasOwnProperty("Properties") ? Object.keys(ctor.Properties).sort() : [];
}
var AnimationGraphManager = class extends ResourceManager {
  constructor(scene) {
    super(scene, AnimationGraph);
  }
  blend1D(anims) {
    if (anims.length <= 1)
      throw new Error("At least 2 animations are required to create a blend graph.");
    let wasm = this.engine.wasm;
    for (var i = 0; i < anims.length; ++i)
      wasm._tempMemInt[i] = anims[i]._id;
    let index = wasm._wl_animationGraph_create1DBlend(wasm._tempMem, anims.length), instance = new AnimationGraph(this._host, index);
    return this._cache[instance.index] = instance, instance;
  }
};
var FetchProgressTransformer = class {
  #progress = 0;
  #callback;
  #totalSize;
  constructor(callback, totalSize = 0) {
    this.#callback = callback, this.#totalSize = totalSize;
  }
  transform(chunk, controller) {
    controller.enqueue(chunk), this.#progress += chunk.length, this.#totalSize > 0 && this.#callback(this.#progress, this.#totalSize);
  }
  flush() {
    this.#callback(this.#progress, this.#progress);
  }
};
var ArrayBufferSink = class {
  #buffer;
  #offset = 0;
  constructor(size = 0) {
    this.#buffer = new Uint8Array(size);
  }
  get arrayBuffer() {
    let arrayBuffer = this.#buffer.buffer;
    return this.#offset < arrayBuffer.byteLength ? arrayBuffer.slice(0, this.#offset) : arrayBuffer;
  }
  write(chunk) {
    let newLength = this.#offset + chunk.length;
    if (newLength > this.#buffer.length) {
      let newBuffer = new Uint8Array(Math.max(this.#buffer.length * 1.5, newLength));
      newBuffer.set(this.#buffer), this.#buffer = newBuffer;
    }
    this.#buffer.set(chunk, this.#offset), this.#offset = newLength;
  }
};
var ArrayBufferSource = class {
  #buffer;
  constructor(buffer) {
    this.#buffer = buffer;
  }
  start(controller) {
    this.#buffer.byteLength > 0 && controller.enqueue(new Uint8Array(this.#buffer)), controller.close();
  }
};
async function fetchWithProgress(path, onProgress, signal) {
  let res = await fetch(path, { signal });
  if (!res.ok)
    throw res.statusText;
  if (!onProgress || !res.body)
    return res.arrayBuffer();
  let size = Number(res.headers.get("Content-Length") ?? 0);
  Number.isNaN(size) && (size = 0);
  let sink = new ArrayBufferSink(size);
  return await res.body.pipeThrough(new TransformStream(new FetchProgressTransformer(onProgress, size))).pipeTo(new WritableStream(sink)), sink.arrayBuffer;
}
async function fetchStreamWithProgress(path, onProgress, signal) {
  let res = await fetch(path, { signal });
  if (!res.ok)
    throw res.statusText;
  let body = res.body ?? new ReadableStream(), size = Number(res.headers.get("Content-Length") ?? 0);
  return Number.isNaN(size) && (size = 0), onProgress ? body.pipeThrough(new TransformStream(new FetchProgressTransformer(onProgress, size))) : body;
}
function getBaseUrl(url) {
  return url.substring(0, url.lastIndexOf("/"));
}
function getFilename(url) {
  url.endsWith("/") && (url = url.substring(0, url.lastIndexOf("/")));
  let lastSlash = url.lastIndexOf("/");
  return lastSlash < 0 ? url : url.substring(lastSlash + 1);
}
var DestroyedObjectInstance = createDestroyedProxy2("object");
var Prefab = class _Prefab {
  static makeUrlLoadOptions(options) {
    return isString(options) ? { url: options } : options;
  }
  static async loadBuffer(options, progress) {
    let opts = _Prefab.makeUrlLoadOptions(options), buffer = await fetchWithProgress(opts.url, progress, opts.signal), baseURL = getBaseUrl(opts.url), filename = getFilename(opts.url);
    return { ...opts, buffer, baseURL, filename };
  }
  static async loadStream(options, progress) {
    let opts = _Prefab.makeUrlLoadOptions(options), stream = await fetchStreamWithProgress(opts.url, progress, opts.signal), baseURL = getBaseUrl(opts.url), filename = getFilename(opts.url);
    return { ...opts, stream, baseURL, filename };
  }
  static validateBufferOptions(options) {
    let { buffer, baseURL, filename = "scene.bin" } = options;
    if (!buffer)
      throw new Error("missing 'buffer' in options");
    if (!isString(baseURL))
      throw new Error("missing 'baseURL' in options");
    let url = baseURL ? `${baseURL}/${filename}` : filename;
    return { buffer, baseURL, url };
  }
  static validateStreamOptions(options) {
    let { stream, baseURL, filename = "scene.bin" } = options;
    if (!stream)
      throw new Error("missing 'stream' in options");
    if (!isString(baseURL))
      throw new Error("missing 'baseURL' in options");
    let url = baseURL ? `${baseURL}/${filename}` : filename;
    return { stream, baseURL, url };
  }
  _index;
  _engine;
  _components;
  _jsComponents = [];
  _pxCallbacks = /* @__PURE__ */ new Map();
  _animations;
  _animationGraphs;
  _skins;
  _objectCache = [];
  _pendingDestroy = 0;
  constructor(engine2, index) {
    this._engine = engine2, this._index = index, this._components = new ComponentManagers(this), this._animations = new ResourceManager(this, Animation2), this._animationGraphs = new AnimationGraphManager(this), this._skins = new ResourceManager(this, Skin);
  }
  addChild() {
    return this.wrap(0).addChild();
  }
  addObject(parent = null) {
    if (parent?.markedDestroyed)
      throw new Error(`Failed to add object. ${parent} is marked as destroyed.`);
    return this.assertOrigin(parent), (parent ?? this.wrap(0)).addChild();
  }
  addObjects(count, parent = null, componentCountHint = 0) {
    let parentId = parent ? parent._id : 0;
    this.engine.wasm.requireTempMem(count * 2);
    let actualCount = this.engine.wasm._wl_scene_add_objects(this._index, parentId, count, componentCountHint || 0, this.engine.wasm._tempMem, this.engine.wasm._tempMemSize >> 1), ids = this.engine.wasm._tempMemUint16.subarray(0, actualCount), wrapper = this.wrap.bind(this);
    return Array.from(ids, wrapper);
  }
  reserveObjects(objectCount, componentCountPerType) {
    let wasm = this.engine.wasm;
    if (!componentCountPerType)
      return;
    let countsPerTypeIndex = wasm._tempMemInt, managerCount = this._components.managersCount;
    for (let i = 0; i < managerCount; ++i)
      countsPerTypeIndex[i] = 0;
    let names = Object.keys(componentCountPerType);
    for (let name of names) {
      let count = componentCountPerType[name], nativeIndex = this._components.getNativeManager(name);
      countsPerTypeIndex[nativeIndex !== null ? nativeIndex : this._components.js] += count;
    }
    wasm._wl_scene_reserve_objects(this._index, objectCount, wasm._tempMem);
  }
  getChildren(out = new Array(this.childrenCount)) {
    return this.wrap(0).getChildren(out);
  }
  getComponents(typeOrClass) {
    let typename = isString(typeOrClass) ? typeOrClass : typeOrClass.TypeName;
    return this._components.componentsFromTypename(typename, false);
  }
  getActiveComponents(typeOrClass) {
    let typename = isString(typeOrClass) ? typeOrClass : typeOrClass.TypeName;
    return this._components.componentsFromTypename(typename, true);
  }
  get children() {
    return this.wrap(0).children;
  }
  get childrenCount() {
    let root = this.wrap(0);
    return this.engine.wasm._wl_object_get_children_count(root._id);
  }
  findByName(name, recursive = false) {
    return this.wrap(0).findByName(name, recursive);
  }
  findByNameDirect(name) {
    return this.wrap(0).findByNameDirect(name);
  }
  findByNameRecursive(name) {
    return this.wrap(0).findByNameRecursive(name);
  }
  wrap(objectId) {
    let cache = this._objectCache;
    return cache[objectId] || (cache[objectId] = new Object3D2(this, objectId));
  }
  destroy() {
    if (this._pendingDestroy > 0)
      throw new Error("It's forbidden to destroy a scene from onDestroy().");
    this._pxCallbacks.clear(), this.engine._destroyScene(this);
  }
  destroyResources(options = {}) {
    let { loaded = true } = options;
    if (loaded)
      for (let manager of [this.engine.textures, this.engine.meshes, this.engine.particleEffects]) {
        let resources = manager.loadedFromScene(this);
        for (let r of resources)
          r.destroy();
      }
  }
  get isActive() {
    return !!this.engine.wasm._wl_scene_active(this._index);
  }
  get baseURL() {
    let wasm = this.engine.wasm, ptr = wasm._wl_scene_get_baseURL(this._index);
    return ptr ? wasm.UTF8ToString(ptr) : "";
  }
  get filename() {
    let wasm = this.engine.wasm, ptr = wasm._wl_scene_get_filename(this._index);
    return ptr ? wasm.UTF8ToString(ptr) : "";
  }
  get animations() {
    return this._animations;
  }
  get animationsGraphs() {
    return this._animationGraphs;
  }
  get skins() {
    return this._skins;
  }
  get engine() {
    return this._engine;
  }
  get isDestroyed() {
    return this._index < 0;
  }
  toString() {
    return this.isDestroyed ? "Scene(destroyed)" : `Scene('${this.filename}', ${this._index})`;
  }
  assertOrigin(other) {
    if (other && other.scene !== this)
      throw new Error(`Attempt to use ${other} from ${other.scene} in ${this}`);
  }
  _initialize() {
    this.engine.wasm._wl_scene_initialize(this._index);
  }
  _destroyObject(localId) {
    let instance = this._objectCache[localId];
    instance && (instance._id = -1, instance._localId = -1, this.engine.erasePrototypeOnDestroy && instance && Object.setPrototypeOf(instance, DestroyedObjectInstance), this._objectCache[localId] = null);
  }
  _createComponentJs(index, id, type, objectId) {
    let component = this._components.createJs(index, id, type, objectId);
    this._onComponentCreated(component, type);
  }
  _destroyComponent(manager, id) {
    let component = this._components.get(manager, id);
    component !== null && (++this._pendingDestroy, this._onComponentDestroyed(component), component._triggerOnDestroy(), --this._pendingDestroy);
  }
  _onComponentCreated(component, type) {
  }
  _onComponentDestroyed(component) {
  }
};
var LogTag = ((LogTag2) => (LogTag2[LogTag2.Engine = 0] = "Engine", LogTag2[LogTag2.Scene = 1] = "Scene", LogTag2[LogTag2.Component = 2] = "Component", LogTag2))(LogTag || {});
var Collider = ((Collider2) => (Collider2[Collider2.Sphere = 0] = "Sphere", Collider2[Collider2.AxisAlignedBox = 1] = "AxisAlignedBox", Collider2[Collider2.Box = 2] = "Box", Collider2))(Collider || {});
var Alignment = ((Alignment2) => (Alignment2[Alignment2.Left = 0] = "Left", Alignment2[Alignment2.Center = 1] = "Center", Alignment2[Alignment2.Right = 2] = "Right", Alignment2))(Alignment || {});
var VerticalAlignment = ((VerticalAlignment2) => (VerticalAlignment2[VerticalAlignment2.Line = 0] = "Line", VerticalAlignment2[VerticalAlignment2.Middle = 1] = "Middle", VerticalAlignment2[VerticalAlignment2.Top = 2] = "Top", VerticalAlignment2[VerticalAlignment2.Bottom = 3] = "Bottom", VerticalAlignment2))(VerticalAlignment || {});
var TextEffect = ((TextEffect2) => (TextEffect2[TextEffect2.None = 0] = "None", TextEffect2[TextEffect2.Outline = 1] = "Outline", TextEffect2[TextEffect2.Shadow = 2] = "Shadow", TextEffect2))(TextEffect || {});
var TextWrapMode = ((TextWrapMode2) => (TextWrapMode2[TextWrapMode2.None = 0] = "None", TextWrapMode2[TextWrapMode2.Soft = 1] = "Soft", TextWrapMode2[TextWrapMode2.Hard = 2] = "Hard", TextWrapMode2[TextWrapMode2.Clip = 3] = "Clip", TextWrapMode2))(TextWrapMode || {});
var InputType = ((InputType3) => (InputType3[InputType3.Head = 0] = "Head", InputType3[InputType3.EyeLeft = 1] = "EyeLeft", InputType3[InputType3.EyeRight = 2] = "EyeRight", InputType3[InputType3.ControllerLeft = 3] = "ControllerLeft", InputType3[InputType3.ControllerRight = 4] = "ControllerRight", InputType3[InputType3.RayLeft = 5] = "RayLeft", InputType3[InputType3.RayRight = 6] = "RayRight", InputType3))(InputType || {});
var ProjectionType = ((ProjectionType2) => (ProjectionType2[ProjectionType2.Perspective = 0] = "Perspective", ProjectionType2[ProjectionType2.Orthographic = 1] = "Orthographic", ProjectionType2))(ProjectionType || {});
var LightType = ((LightType2) => (LightType2[LightType2.Point = 0] = "Point", LightType2[LightType2.Spot = 1] = "Spot", LightType2[LightType2.Sun = 2] = "Sun", LightType2))(LightType || {});
var AnimationState = ((AnimationState2) => (AnimationState2[AnimationState2.Playing = 0] = "Playing", AnimationState2[AnimationState2.Paused = 1] = "Paused", AnimationState2[AnimationState2.Stopped = 2] = "Stopped", AnimationState2))(AnimationState || {});
var RootMotionMode = ((RootMotionMode2) => (RootMotionMode2[RootMotionMode2.None = 0] = "None", RootMotionMode2[RootMotionMode2.ApplyToOwner = 1] = "ApplyToOwner", RootMotionMode2[RootMotionMode2.Script = 2] = "Script", RootMotionMode2))(RootMotionMode || {});
var ForceMode = ((ForceMode2) => (ForceMode2[ForceMode2.Force = 0] = "Force", ForceMode2[ForceMode2.Impulse = 1] = "Impulse", ForceMode2[ForceMode2.VelocityChange = 2] = "VelocityChange", ForceMode2[ForceMode2.Acceleration = 3] = "Acceleration", ForceMode2))(ForceMode || {});
var CollisionEventType = ((CollisionEventType2) => (CollisionEventType2[CollisionEventType2.Touch = 0] = "Touch", CollisionEventType2[CollisionEventType2.TouchLost = 1] = "TouchLost", CollisionEventType2[CollisionEventType2.TriggerTouch = 2] = "TriggerTouch", CollisionEventType2[CollisionEventType2.TriggerTouchLost = 3] = "TriggerTouchLost", CollisionEventType2))(CollisionEventType || {});
var Shape = ((Shape2) => (Shape2[Shape2.None = 0] = "None", Shape2[Shape2.Sphere = 1] = "Sphere", Shape2[Shape2.Capsule = 2] = "Capsule", Shape2[Shape2.Box = 3] = "Box", Shape2[Shape2.Plane = 4] = "Plane", Shape2[Shape2.ConvexMesh = 5] = "ConvexMesh", Shape2[Shape2.TriangleMesh = 6] = "TriangleMesh", Shape2))(Shape || {});
var MeshAttribute = ((MeshAttribute2) => (MeshAttribute2[MeshAttribute2.Position = 0] = "Position", MeshAttribute2[MeshAttribute2.Tangent = 1] = "Tangent", MeshAttribute2[MeshAttribute2.Normal = 2] = "Normal", MeshAttribute2[MeshAttribute2.TextureCoordinate = 3] = "TextureCoordinate", MeshAttribute2[MeshAttribute2.Color = 4] = "Color", MeshAttribute2[MeshAttribute2.JointId = 5] = "JointId", MeshAttribute2[MeshAttribute2.JointWeight = 6] = "JointWeight", MeshAttribute2[MeshAttribute2.SecondaryTextureCoordinate = 7] = "SecondaryTextureCoordinate", MeshAttribute2))(MeshAttribute || {});
var GraphicsApi = ((GraphicsApi2) => (GraphicsApi2[GraphicsApi2.WebGL2 = 0] = "WebGL2", GraphicsApi2[GraphicsApi2.WebGPU = 1] = "WebGPU", GraphicsApi2))(GraphicsApi || {});
function isMeshShape(shape) {
  return shape === 5 || shape === 6;
}
function isBaseComponentClass(value) {
  return !!value && value.hasOwnProperty("_isBaseComponent") && value._isBaseComponent;
}
var UP_VECTOR = [0, 1, 0];
var SQRT_3 = Math.sqrt(3);
var _a;
var Component3 = (_a = class {
  static _pack(scene, id) {
    return scene << 22 | id;
  }
  static _inheritProperties() {
    inheritProperties(this);
  }
  _manager;
  _id;
  _localId;
  _object;
  _indexInSystem = null;
  _scene;
  constructor(scene, manager = -1, id = -1) {
    this._scene = scene, this._manager = manager, this._localId = id, this._id = _a._pack(scene._index, id), this._object = null;
  }
  get scene() {
    return this._scene;
  }
  get engine() {
    return this._scene.engine;
  }
  get type() {
    return this.constructor.TypeName;
  }
  get object() {
    if (!this._object) {
      let objectId = this.engine.wasm._wl_component_get_object(this._manager, this._id);
      this._object = this._scene.wrap(objectId);
    }
    return this._object;
  }
  set active(active) {
    this.engine.wasm._wl_component_setActive(this._manager, this._id, active);
  }
  get active() {
    return this.markedActive && this._scene.isActive;
  }
  get markedActive() {
    return this.engine.wasm._wl_component_isActive(this._manager, this._id) != 0;
  }
  copy(src) {
    let properties = this.constructor.Properties;
    if (!properties)
      return this;
    for (let name in properties) {
      let property2 = properties[name], value = src[name];
      if (value === void 0)
        continue;
      let cloner = property2.cloner ?? defaultPropertyCloner;
      this[name] = cloner.clone(property2.type, value);
    }
    return this;
  }
  destroy() {
    let manager = this._manager;
    manager < 0 || this._id < 0 || this.engine.wasm._wl_component_remove(manager, this._id);
  }
  equals(otherComponent) {
    return otherComponent ? this._manager === otherComponent._manager && this._id === otherComponent._id : false;
  }
  resetProperties() {
    return resetComponentProperties(this), this;
  }
  reset() {
    return this.resetProperties();
  }
  validateProperties() {
    let ctor = this.constructor;
    if (ctor.Properties) {
      for (let name in ctor.Properties)
        if (ctor.Properties[name].required && !this[name])
          throw new Error(`Property '${name}' is required but was not initialized`);
    }
  }
  toString() {
    return this.isDestroyed ? "Component(destroyed)" : `Component('${this.type}', ${this._localId})`;
  }
  get isDestroyed() {
    return this._id < 0;
  }
  _copy(src, offsetsPtr, copyInfoPtr) {
    let wasm = this.engine.wasm, offsets = wasm.HEAPU32, offsetsStart = offsetsPtr >>> 2, copyInfoStart = copyInfoPtr >>> 1, srcRootIndex = wasm.HEAPU16[copyInfoStart], srcRootSize = wasm.HEAPU16[copyInfoStart + 1], dstRootIndex = wasm.HEAPU16[copyInfoStart + 2], destScene = this._scene, ctor = this.constructor;
    for (let name in ctor.Properties) {
      let value = src[name];
      if (value === null) {
        this[name] = null;
        continue;
      }
      let prop = ctor.Properties[name], offset = offsets[offsetsStart + prop.type], retargeted = null;
      switch (prop.type) {
        case 6: {
          let index = wasm._wl_object_index(value._id) + offset, dist2 = index - srcRootIndex;
          dist2 >= 0 && dist2 <= srcRootSize && (index = dstRootIndex + dist2);
          let id = wasm._wl_object_id(destScene._index, index);
          retargeted = destScene.wrap(id);
          break;
        }
        case 10:
          retargeted = destScene.animations.wrap(offset + value._index);
          break;
        case 11:
          retargeted = destScene.skins.wrap(offset + value._index);
          break;
        default:
          retargeted = (prop.cloner ?? defaultPropertyCloner).clone(prop.type, value);
          break;
      }
      this[name] = retargeted;
    }
    return this;
  }
  _triggerInit() {
    if (this.init)
      try {
        this.init();
      } catch (e) {
        this.engine.log.error(2, `Exception during ${this.type} init() on object ${this.object.name}`), this.engine.log.error(2, e);
      }
    let oldActivate = this.onActivate;
    this.onActivate = function() {
      this.onActivate = oldActivate;
      let failed = false;
      try {
        this.validateProperties();
      } catch (e) {
        this.engine.log.error(2, `Exception during ${this.type} validateProperties() on object ${this.object.name}`), this.engine.log.error(2, e), failed = true;
      }
      try {
        this.start?.();
      } catch (e) {
        this.engine.log.error(2, `Exception during ${this.type} start() on object ${this.object.name}`), this.engine.log.error(2, e), failed = true;
      }
      if (failed || !this.markedActive) {
        failed && (this.active = false);
        return;
      }
      if (this.onActivate)
        try {
          this.onActivate();
        } catch (e) {
          this.engine.log.error(2, `Exception during ${this.type} onActivate() on object ${this.object.name}`), this.engine.log.error(2, e);
        }
    };
  }
  _triggerUpdate(dt) {
    if (this.update)
      try {
        this.update(dt);
      } catch (e) {
        this.engine.log.error(2, `Exception during ${this.type} update() on object ${this.object.name}`), this.engine.log.error(2, e), this.engine.wasm._deactivate_component_on_error && (this.active = false);
      }
  }
  _triggerOnActivate() {
    if (this.onActivate)
      try {
        this.onActivate();
      } catch (e) {
        this.engine.log.error(2, `Exception during ${this.type} onActivate() on object ${this.object.name}`), this.engine.log.error(2, e);
      }
  }
  _triggerOnDeactivate() {
    if (this.onDeactivate)
      try {
        this.onDeactivate();
      } catch (e) {
        this.engine.log.error(2, `Exception during ${this.type} onDeactivate() on object ${this.object.name}`), this.engine.log.error(2, e);
      }
  }
  _triggerOnDestroy() {
    try {
      this.onDestroy && this.onDestroy();
    } catch (e) {
      this.engine.log.error(2, `Exception during ${this.type} onDestroy() on object ${this.object.name}`), this.engine.log.error(2, e);
    }
    this._scene._components.destroy(this);
  }
}, __publicField(_a, "_isBaseComponent", true), __publicField(_a, "_propertyOrder", []), __publicField(_a, "TypeName"), __publicField(_a, "Properties"), __publicField(_a, "InheritProperties"), __publicField(_a, "onRegister"), __publicField(_a, "UpdateAfter"), __publicField(_a, "UpdateBefore"), _a);
var _a2;
var BrokenComponent = (_a2 = class extends Component3 {
}, __publicField(_a2, "TypeName", "__broken-component__"), _a2);
function inheritProperties(target) {
  let chain = [], curr = target;
  for (; curr && !isBaseComponentClass(curr); ) {
    let comp = curr;
    if (!(comp.hasOwnProperty("InheritProperties") ? comp.InheritProperties : true))
      break;
    comp.hasOwnProperty("Properties") && chain.push(comp), curr = Object.getPrototypeOf(curr);
  }
  if (!chain.length || chain.length === 1 && chain[0] === target)
    return;
  let merged = {};
  for (let i = chain.length - 1; i >= 0; --i)
    Object.assign(merged, chain[i].Properties);
  target.Properties = merged;
}
var _a3;
var CollisionComponent = (_a3 = class extends Component3 {
  getExtents(out = new Float32Array(3)) {
    let wasm = this.engine.wasm, ptr = wasm._wl_collision_component_get_extents(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out;
  }
  get collider() {
    return this.engine.wasm._wl_collision_component_get_collider(this._id);
  }
  set collider(collider) {
    this.engine.wasm._wl_collision_component_set_collider(this._id, collider);
  }
  get extents() {
    let wasm = this.engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_collision_component_get_extents(this._id), 3);
  }
  set extents(extents) {
    let wasm = this.engine.wasm, ptr = wasm._wl_collision_component_get_extents(this._id) / 4;
    wasm.HEAPF32[ptr] = extents[0], wasm.HEAPF32[ptr + 1] = extents[1], wasm.HEAPF32[ptr + 2] = extents[2];
  }
  get radius() {
    let wasm = this.engine.wasm;
    if (this.collider === 0)
      return wasm.HEAPF32[wasm._wl_collision_component_get_extents(this._id) >> 2];
    let extents = new Float32Array(wasm.HEAPF32.buffer, wasm._wl_collision_component_get_extents(this._id), 3), x2 = extents[0] * extents[0], y2 = extents[1] * extents[1], z2 = extents[2] * extents[2];
    return Math.sqrt(x2 + y2 + z2) / 2;
  }
  set radius(radius) {
    let length = this.collider === 0 ? radius : 2 * radius / SQRT_3;
    this.extents.set([length, length, length]);
  }
  get group() {
    return this.engine.wasm._wl_collision_component_get_group(this._id);
  }
  set group(group) {
    this.engine.wasm._wl_collision_component_set_group(this._id, group);
  }
  set visualize(b) {
    this.engine.wasm._wl_collision_component_set_visualize(this._id, b);
  }
  get visualize() {
    return !!this.engine.wasm._wl_collision_component_get_visualize(this._id);
  }
  queryOverlaps() {
    let count = this.engine.wasm._wl_collision_component_query_overlaps(this._id, this.engine.wasm._tempMem, this.engine.wasm._tempMemSize >> 1), overlaps = new Array(count);
    for (let i = 0; i < count; ++i) {
      let id = this.engine.wasm._tempMemUint16[i];
      overlaps[i] = this._scene._components.wrapCollision(id);
    }
    return overlaps;
  }
}, __publicField(_a3, "TypeName", "collision"), _a3);
__decorateClass([nativeProperty()], CollisionComponent.prototype, "collider", 1), __decorateClass([nativeProperty()], CollisionComponent.prototype, "extents", 1), __decorateClass([nativeProperty()], CollisionComponent.prototype, "group", 1), __decorateClass([nativeProperty()], CollisionComponent.prototype, "visualize", 1);
var _a4;
var TextComponent = (_a4 = class extends Component3 {
  get alignment() {
    return this.engine.wasm._wl_text_component_get_horizontal_alignment(this._id);
  }
  set alignment(alignment) {
    this.engine.wasm._wl_text_component_set_horizontal_alignment(this._id, alignment);
  }
  get verticalAlignment() {
    return this.engine.wasm._wl_text_component_get_vertical_alignment(this._id);
  }
  set verticalAlignment(verticalAlignment) {
    this.engine.wasm._wl_text_component_set_vertical_alignment(this._id, verticalAlignment);
  }
  get justification() {
    return this.verticalAlignment;
  }
  set justification(justification) {
    this.verticalAlignment = justification;
  }
  get justified() {
    return !!this.engine.wasm._wl_text_component_get_justified(this._id);
  }
  set justified(justified) {
    this.engine.wasm._wl_text_component_set_justified(this._id, justified);
  }
  get characterSpacing() {
    return this.engine.wasm._wl_text_component_get_character_spacing(this._id);
  }
  set characterSpacing(spacing) {
    this.engine.wasm._wl_text_component_set_character_spacing(this._id, spacing);
  }
  get lineSpacing() {
    return this.engine.wasm._wl_text_component_get_line_spacing(this._id);
  }
  set lineSpacing(spacing) {
    this.engine.wasm._wl_text_component_set_line_spacing(this._id, spacing);
  }
  get effect() {
    return this.engine.wasm._wl_text_component_get_effect(this._id);
  }
  set effect(effect) {
    this.engine.wasm._wl_text_component_set_effect(this._id, effect);
  }
  get effectOffset() {
    return this.getEffectOffset();
  }
  set effectOffset(offset) {
    this.setEffectOffset(offset);
  }
  getEffectOffset(out = new Float32Array(2)) {
    let wasm = this.engine.wasm;
    return wasm._wl_text_component_get_effectOffset(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out;
  }
  setEffectOffset(offset) {
    let wasm = this.engine.wasm;
    wasm._tempMemFloat.set(offset), wasm._wl_text_component_set_effectOffset(this._id, wasm._tempMem);
  }
  get wrapMode() {
    return this.engine.wasm._wl_text_component_get_wrapMode(this._id);
  }
  set wrapMode(wrapMode) {
    this.engine.wasm._wl_text_component_set_wrapMode(this._id, wrapMode);
  }
  get wrapWidth() {
    return this.engine.wasm._wl_text_component_get_wrapWidth(this._id);
  }
  set wrapWidth(width) {
    this.engine.wasm._wl_text_component_set_wrapWidth(this._id, width);
  }
  get text() {
    let wasm = this.engine.wasm, ptr = wasm._wl_text_component_get_text(this._id);
    return wasm.UTF8ToString(ptr);
  }
  set text(text) {
    let wasm = this.engine.wasm;
    wasm._wl_text_component_set_text(this._id, wasm.tempUTF8(text.toString()));
  }
  set material(material) {
    let matIndex = material ? material._id : 0;
    this.engine.wasm._wl_text_component_set_material(this._id, matIndex);
  }
  get material() {
    let index = this.engine.wasm._wl_text_component_get_material(this._id);
    return this.engine.materials.wrap(index);
  }
  getBoundingBoxForText(text, out = new Float32Array(4)) {
    let wasm = this.engine.wasm, textPtr = wasm.tempUTF8(text, 4 * 4);
    return this.engine.wasm._wl_text_component_get_boundingBox(this._id, textPtr, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out[3] = wasm._tempMemFloat[3], out;
  }
  getBoundingBox(out = new Float32Array(4)) {
    let wasm = this.engine.wasm;
    return this.engine.wasm._wl_text_component_get_boundingBox(this._id, 0, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out[3] = wasm._tempMemFloat[3], out;
  }
}, __publicField(_a4, "TypeName", "text"), _a4);
__decorateClass([nativeProperty()], TextComponent.prototype, "alignment", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "verticalAlignment", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "justification", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "justified", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "characterSpacing", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "lineSpacing", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "effect", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "effectOffset", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "wrapMode", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "wrapWidth", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "text", 1), __decorateClass([nativeProperty()], TextComponent.prototype, "material", 1);
var _a5;
var ViewComponent = (_a5 = class extends Component3 {
  get projectionType() {
    return this.engine.wasm._wl_view_component_get_projectionType(this._id);
  }
  set projectionType(type) {
    this.engine.wasm._wl_view_component_set_projectionType(this._id, type);
  }
  getProjectionMatrix(out = new Float32Array(16)) {
    let wasm = this.engine.wasm;
    wasm.requireTempMem(16 * 4), wasm._wl_view_component_get_projectionMatrix(this._id, wasm._tempMem);
    for (let i = 0; i < 16; ++i)
      out[i] = wasm._tempMemFloat[i];
    return out;
  }
  get projectionMatrix() {
    return this.getProjectionMatrix();
  }
  _setProjectionMatrix(v) {
    let wasm = this._scene.engine.wasm;
    wasm.requireTempMem(16 * 4), wasm._tempMemFloat.set(v), wasm._wl_view_component_set_projectionMatrix(this._id, wasm._tempMem);
  }
  _generateProjectionMatrix() {
    this._scene.engine.wasm._wl_view_component_generate_projectionMatrix(this._id);
  }
  get near() {
    return this.engine.wasm._wl_view_component_get_near(this._id);
  }
  set near(near) {
    this.engine.wasm._wl_view_component_set_near(this._id, near), this.engine.xr && this.scene.isActive && this.active && this.engine.webxr.updateProjectionParams(near, this.far);
  }
  get far() {
    return this.engine.wasm._wl_view_component_get_far(this._id);
  }
  set far(far) {
    this.engine.wasm._wl_view_component_set_far(this._id, far), this.engine.xr && this.scene.isActive && this.active && this.engine.webxr.updateProjectionParams(this.near, far);
  }
  get fov() {
    return this.engine.wasm._wl_view_component_get_fov(this._id);
  }
  set fov(fov) {
    this.engine.wasm._wl_view_component_set_fov(this._id, fov);
  }
  getViewport(out = new Int32Array(4)) {
    let wasm = this.engine.wasm, ptr = wasm._wl_view_component_get_viewport(this._id) / 4;
    for (let i = 0; i < 4; ++i)
      out[i] = wasm.HEAP32[ptr + i];
    return out;
  }
  get viewport() {
    return this.getViewport();
  }
  _setViewport(x, y, width, height) {
    this._scene.engine.wasm._wl_view_component_set_viewport(this._id, x, y, width, height);
  }
  get extent() {
    return this.engine.wasm._wl_view_component_get_extent(this._id);
  }
  set extent(extent) {
    this.engine.wasm._wl_view_component_set_extent(this._id, extent);
  }
  get exposure() {
    return this.engine.wasm._wl_view_component_get_exposure(this._id);
  }
  set exposure(exposure) {
    this.engine.wasm._wl_view_component_set_exposure(this._id, exposure);
  }
  getDirectionForScreenPosition(x, y, out = new Float32Array(3)) {
    let wasm = this.engine.wasm;
    return this.getViewport(wasm._tempMemInt), x = (x + 0.5) / Math.max(wasm._tempMemInt[2], 1), y = (y + 0.5) / Math.max(wasm._tempMemInt[3], 1), x = x * 2 - 1, y = -y * 2 + 1, wasm._wl_view_component_get_directionForScreenPosition(this._id, x, y, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
}, __publicField(_a5, "TypeName", "view"), _a5);
__decorateClass([nativeProperty()], ViewComponent.prototype, "projectionType", 1), __decorateClass([enumerable()], ViewComponent.prototype, "projectionMatrix", 1), __decorateClass([nativeProperty()], ViewComponent.prototype, "near", 1), __decorateClass([nativeProperty()], ViewComponent.prototype, "far", 1), __decorateClass([nativeProperty()], ViewComponent.prototype, "fov", 1), __decorateClass([enumerable()], ViewComponent.prototype, "viewport", 1), __decorateClass([nativeProperty()], ViewComponent.prototype, "extent", 1), __decorateClass([nativeProperty()], ViewComponent.prototype, "exposure", 1);
var _a6;
var InputComponent = (_a6 = class extends Component3 {
  get inputType() {
    return this.engine.wasm._wl_input_component_get_type(this._id);
  }
  set inputType(type) {
    this.engine.wasm._wl_input_component_set_type(this._id, type);
  }
  get xrInputSource() {
    let xr = this.engine.xr;
    if (!xr)
      return null;
    for (let inputSource of xr.session.inputSources)
      if (inputSource.handedness == this.handedness)
        return inputSource;
    return null;
  }
  get handedness() {
    let inputType = this.inputType;
    return inputType == 4 || inputType == 6 || inputType == 2 ? "right" : inputType == 3 || inputType == 5 || inputType == 1 ? "left" : null;
  }
}, __publicField(_a6, "TypeName", "input"), _a6);
__decorateClass([nativeProperty()], InputComponent.prototype, "inputType", 1), __decorateClass([enumerable()], InputComponent.prototype, "xrInputSource", 1), __decorateClass([enumerable()], InputComponent.prototype, "handedness", 1);
var _a7;
var LightComponent = (_a7 = class extends Component3 {
  getColor(out = new Float32Array(3)) {
    let wasm = this.engine.wasm, ptr = wasm._wl_light_component_get_color(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out;
  }
  setColor(c) {
    let wasm = this.engine.wasm, ptr = wasm._wl_light_component_get_color(this._id) / 4;
    wasm.HEAPF32[ptr] = c[0], wasm.HEAPF32[ptr + 1] = c[1], wasm.HEAPF32[ptr + 2] = c[2];
  }
  get color() {
    let wasm = this.engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_light_component_get_color(this._id), 3);
  }
  set color(c) {
    this.color.set(c);
  }
  get lightType() {
    return this.engine.wasm._wl_light_component_get_type(this._id);
  }
  set lightType(t) {
    this.engine.wasm._wl_light_component_set_type(this._id, t);
  }
  get intensity() {
    return this.engine.wasm._wl_light_component_get_intensity(this._id);
  }
  set intensity(intensity) {
    this.engine.wasm._wl_light_component_set_intensity(this._id, intensity);
  }
  get outerAngle() {
    return this.engine.wasm._wl_light_component_get_outerAngle(this._id);
  }
  set outerAngle(angle) {
    this.engine.wasm._wl_light_component_set_outerAngle(this._id, angle);
  }
  get innerAngle() {
    return this.engine.wasm._wl_light_component_get_innerAngle(this._id);
  }
  set innerAngle(angle) {
    this.engine.wasm._wl_light_component_set_innerAngle(this._id, angle);
  }
  get shadows() {
    return !!this.engine.wasm._wl_light_component_get_shadows(this._id);
  }
  set shadows(b) {
    this.engine.wasm._wl_light_component_set_shadows(this._id, b);
  }
  get shadowRange() {
    return this.engine.wasm._wl_light_component_get_shadowRange(this._id);
  }
  set shadowRange(range) {
    this.engine.wasm._wl_light_component_set_shadowRange(this._id, range);
  }
  get shadowBias() {
    return this.engine.wasm._wl_light_component_get_shadowBias(this._id);
  }
  set shadowBias(bias) {
    this.engine.wasm._wl_light_component_set_shadowBias(this._id, bias);
  }
  get shadowNormalBias() {
    return this.engine.wasm._wl_light_component_get_shadowNormalBias(this._id);
  }
  set shadowNormalBias(bias) {
    this.engine.wasm._wl_light_component_set_shadowNormalBias(this._id, bias);
  }
  get shadowTexelSize() {
    return this.engine.wasm._wl_light_component_get_shadowTexelSize(this._id);
  }
  set shadowTexelSize(size) {
    this.engine.wasm._wl_light_component_set_shadowTexelSize(this._id, size);
  }
  get cascadeCount() {
    return this.engine.wasm._wl_light_component_get_cascadeCount(this._id);
  }
  set cascadeCount(count) {
    this.engine.wasm._wl_light_component_set_cascadeCount(this._id, count);
  }
}, __publicField(_a7, "TypeName", "light"), _a7);
__decorateClass([nativeProperty()], LightComponent.prototype, "color", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "lightType", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "intensity", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "outerAngle", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "innerAngle", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "shadows", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "shadowRange", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "shadowBias", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "shadowNormalBias", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "shadowTexelSize", 1), __decorateClass([nativeProperty()], LightComponent.prototype, "cascadeCount", 1);
var _a8;
var AnimationComponent = (_a8 = class extends Component3 {
  onEvent = new Emitter();
  set animation(anim) {
    if (this.scene.assertOrigin(anim), anim instanceof AnimationGraph) {
      this.animationGraph = anim;
      return;
    }
    this.engine.wasm._wl_animation_component_set_animation(this._id, anim ? anim._id : 0);
  }
  get animation() {
    let index = this.engine.wasm._wl_animation_component_get_animation(this._id);
    return this._scene.animations.wrap(index);
  }
  get animationGraph() {
    let index = this.engine.wasm._wl_animation_component_get_animationGraph(this._id);
    return this.scene.animationsGraphs.wrap(index);
  }
  set animationGraph(graph) {
    this.engine.wasm._wl_animation_component_set_animationGraph(this._id, graph ? graph._id : 0);
  }
  set playCount(playCount) {
    this.engine.wasm._wl_animation_component_set_playCount(this._id, playCount);
  }
  get playCount() {
    return this.engine.wasm._wl_animation_component_get_playCount(this._id);
  }
  set speed(speed) {
    this.engine.wasm._wl_animation_component_set_speed(this._id, speed);
  }
  get speed() {
    return this.engine.wasm._wl_animation_component_get_speed(this._id);
  }
  get state() {
    return this.engine.wasm._wl_animation_component_state(this._id);
  }
  get rootMotionMode() {
    return this.engine.wasm._wl_animation_component_get_rootMotionMode(this._id);
  }
  set rootMotionMode(mode) {
    this.engine.wasm._wl_animation_component_set_rootMotionMode(this._id, mode);
  }
  get iteration() {
    return this.engine.wasm._wl_animation_component_get_iteration(this._id);
  }
  get position() {
    return this.engine.wasm._wl_animation_component_get_position(this._id);
  }
  get duration() {
    return this.engine.wasm._wl_animation_component_get_duration(this._id);
  }
  play() {
    this.engine.wasm._wl_animation_component_play(this._id);
  }
  stop() {
    this.engine.wasm._wl_animation_component_stop(this._id);
  }
  pause() {
    this.engine.wasm._wl_animation_component_pause(this._id);
  }
  getFloatParameter(name) {
    let wasm = this.engine.wasm, index = wasm._wl_animation_component_getGraphParamIndex(this._id, wasm.tempUTF8(name));
    if (index === -1)
      throw Error(`Missing parameter '${name}'`);
    return wasm._wl_animation_component_getGraphParamValue(this._id, index, wasm._tempMem), wasm._tempMemFloat[0];
  }
  setFloatParameter(name, value) {
    let wasm = this.engine.wasm, index = wasm._wl_animation_component_getGraphParamIndex(this._id, wasm.tempUTF8(name));
    if (index === -1)
      throw Error(`Missing parameter '${name}'`);
    wasm._tempMemFloat[0] = value, wasm._wl_animation_component_setGraphParamValue(this._id, index, wasm._tempMem);
  }
  getRootMotionTranslation(out = new Float32Array(3)) {
    let wasm = this.engine.wasm;
    return wasm._wl_animation_component_get_rootMotion_translation(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  getRootMotionRotation(out = new Float32Array(3)) {
    let wasm = this.engine.wasm;
    return wasm._wl_animation_component_get_rootMotion_rotation(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
}, __publicField(_a8, "TypeName", "animation"), _a8);
__decorateClass([nativeProperty()], AnimationComponent.prototype, "animation", 1), __decorateClass([nativeProperty()], AnimationComponent.prototype, "animationGraph", 1), __decorateClass([nativeProperty()], AnimationComponent.prototype, "playCount", 1), __decorateClass([nativeProperty()], AnimationComponent.prototype, "speed", 1), __decorateClass([enumerable()], AnimationComponent.prototype, "state", 1), __decorateClass([nativeProperty()], AnimationComponent.prototype, "rootMotionMode", 1);
var _a9;
var MeshComponent = (_a9 = class extends Component3 {
  set material(material) {
    this.engine.wasm._wl_mesh_component_set_material(this._id, material ? material._id : 0);
  }
  get material() {
    let index = this.engine.wasm._wl_mesh_component_get_material(this._id);
    return this.engine.materials.wrap(index);
  }
  get mesh() {
    let index = this.engine.wasm._wl_mesh_component_get_mesh(this._id);
    return this.engine.meshes.wrap(index);
  }
  set mesh(mesh) {
    this.engine.wasm._wl_mesh_component_set_mesh(this._id, mesh?._id ?? 0);
  }
  get skin() {
    let index = this.engine.wasm._wl_mesh_component_get_skin(this._id);
    return this._scene.skins.wrap(index);
  }
  set skin(skin) {
    this.scene.assertOrigin(skin), this.engine.wasm._wl_mesh_component_set_skin(this._id, skin ? skin._id : 0);
  }
  get morphTargets() {
    let index = this.engine.wasm._wl_mesh_component_get_morph_targets(this._id);
    return this.engine.morphTargets.wrap(index);
  }
  set morphTargets(morphTargets) {
    this.engine.wasm._wl_mesh_component_set_morph_targets(this._id, morphTargets?._id ?? 0);
  }
  get morphTargetWeights() {
    return this.getMorphTargetWeights();
  }
  set morphTargetWeights(weights) {
    this.setMorphTargetWeights(weights);
  }
  getMorphTargetWeights(out) {
    let wasm = this.engine.wasm, count = wasm._wl_mesh_component_get_morph_target_weights(this._id, wasm._tempMem);
    out || (out = new Float32Array(count));
    for (let i = 0; i < count; ++i)
      out[i] = wasm._tempMemFloat[i];
    return out;
  }
  getMorphTargetWeight(target) {
    let count = this.morphTargets?.count ?? 0;
    if (target >= count)
      throw new Error(`Index ${target} is out of bounds for ${count} targets`);
    return this.engine.wasm._wl_mesh_component_get_morph_target_weight(this._id, target);
  }
  setMorphTargetWeights(weights) {
    let count = this.morphTargets?.count ?? 0;
    if (weights.length !== count)
      throw new Error(`Expected ${count} weights but got ${weights.length}`);
    let wasm = this.engine.wasm;
    wasm._tempMemFloat.set(weights), wasm._wl_mesh_component_set_morph_target_weights(this._id, wasm._tempMem, weights.length);
  }
  setMorphTargetWeight(target, weight) {
    let count = this.morphTargets?.count ?? 0;
    if (target >= count)
      throw new Error(`Index ${target} is out of bounds for ${count} targets`);
    this.engine.wasm._wl_mesh_component_set_morph_target_weight(this._id, target, weight);
  }
}, __publicField(_a9, "TypeName", "mesh"), _a9);
__decorateClass([nativeProperty()], MeshComponent.prototype, "material", 1), __decorateClass([nativeProperty()], MeshComponent.prototype, "mesh", 1), __decorateClass([nativeProperty()], MeshComponent.prototype, "skin", 1), __decorateClass([nativeProperty()], MeshComponent.prototype, "morphTargets", 1), __decorateClass([nativeProperty()], MeshComponent.prototype, "morphTargetWeights", 1);
var ParticleReplacementPolicy = ((ParticleReplacementPolicy2) => (ParticleReplacementPolicy2[ParticleReplacementPolicy2.DontReplace = 0] = "DontReplace", ParticleReplacementPolicy2[ParticleReplacementPolicy2.ReplaceOldest = 1] = "ReplaceOldest", ParticleReplacementPolicy2))(ParticleReplacementPolicy || {});
var _a10;
var ParticleEffectComponent = (_a10 = class extends Component3 {
  get particleEffect() {
    let index = this.engine.wasm._wl_particleEffect_component_get_particleEffect(this._id);
    return this.engine.particleEffects.wrap(index);
  }
  set particleEffect(particleEffect) {
    this.engine.wasm._wl_particleEffect_component_set_particleEffect(this._id, particleEffect?._id ?? 0);
  }
  spawn(count = 1, lifetime = 0, replacementPolicy = 0) {
    if (lifetime ??= 0, count < 0)
      throw new Error("Particle count must be non-negative");
    if (lifetime < 0)
      throw new Error("Particle lifetime must be non-negative");
    return this.engine.wasm._wl_particleEffect_component_spawnParticles(this._id, count, lifetime, replacementPolicy);
  }
  get aliveCount() {
    return this.engine.wasm._wl_particleEffect_component_aliveCount(this._id);
  }
  get ids() {
    let offset = this.engine.wasm._wl_particleEffect_component_get_ids(this._id);
    return offset ? new Uint16Array(this.engine.wasm.HEAPU16.buffer, offset, this.particleEffect.maxCount) : null;
  }
  get transforms() {
    let offset = this.engine.wasm._wl_particleEffect_component_get_transforms(this._id);
    return offset ? new AttributeAccessor(this.engine, { attribute: 0, offset, stride: 4 * 8, formatSize: 4 * 8, componentCount: 8, arraySize: 1, length: this.particleEffect.maxCount, bufferType: Float32Array }) : null;
  }
  get scalings() {
    let offset = this.engine.wasm._wl_particleEffect_component_get_scalings(this._id);
    return offset ? new AttributeAccessor(this.engine, { attribute: 0, offset, stride: 4 * 3, formatSize: 4 * 3, componentCount: 3, arraySize: 1, length: this.particleEffect.maxCount, bufferType: Float32Array }) : null;
  }
  get lifetimes() {
    let offset = this.engine.wasm._wl_particleEffect_component_get_lifetimes(this._id);
    return offset ? new AttributeAccessor(this.engine, { attribute: 0, offset, stride: 4 * 2, formatSize: 4 * 2, componentCount: 2, arraySize: 1, length: this.particleEffect.maxCount, bufferType: Float32Array }) : null;
  }
  get colors() {
    let offset = this.engine.wasm._wl_particleEffect_component_get_colors(this._id);
    return offset ? new AttributeAccessor(this.engine, { attribute: 0, offset, stride: 4 * 4, formatSize: 4 * 4, componentCount: 4, arraySize: 1, length: this.particleEffect.maxCount, bufferType: Float32Array }) : null;
  }
  get instanceData() {
    let offset = this.engine.wasm._wl_particleEffect_component_get_instanceData(this._id);
    return offset ? new AttributeAccessor(this.engine, { attribute: 0, offset, stride: 4 * 4, formatSize: 4 * 4, componentCount: 4, arraySize: 1, length: this.particleEffect.maxCount, bufferType: Float32Array }) : null;
  }
  update(count) {
    this.engine.wasm._wl_particleEffect_component_update(this._id, count);
  }
}, __publicField(_a10, "TypeName", "particle-effect"), _a10);
__decorateClass([nativeProperty()], ParticleEffectComponent.prototype, "particleEffect", 1);
var LockAxis = ((LockAxis2) => (LockAxis2[LockAxis2.None = 0] = "None", LockAxis2[LockAxis2.X = 1] = "X", LockAxis2[LockAxis2.Y = 2] = "Y", LockAxis2[LockAxis2.Z = 4] = "Z", LockAxis2))(LockAxis || {});
var _a11;
var PhysXComponent = (_a11 = class extends Component3 {
  getTranslationOffset(out = new Float32Array(3)) {
    let wasm = this.engine.wasm;
    return wasm._wl_physx_component_get_offsetTranslation(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  getRotationOffset(out = new Float32Array(4)) {
    let wasm = this.engine.wasm, ptr = wasm._wl_physx_component_get_offsetTransform(this._id) >> 2;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out[3] = wasm.HEAPF32[ptr + 3], out;
  }
  getExtents(out = new Float32Array(3)) {
    let wasm = this.engine.wasm, ptr = wasm._wl_physx_component_get_extents(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out;
  }
  getLinearVelocity(out = new Float32Array(3)) {
    let wasm = this.engine.wasm, tempMemFloat = wasm._tempMemFloat;
    return wasm._wl_physx_component_get_linearVelocity(this._id, wasm._tempMem), out[0] = tempMemFloat[0], out[1] = tempMemFloat[1], out[2] = tempMemFloat[2], out;
  }
  getAngularVelocity(out = new Float32Array(3)) {
    let wasm = this.engine.wasm, tempMemFloat = wasm._tempMemFloat;
    return wasm._wl_physx_component_get_angularVelocity(this._id, wasm._tempMem), out[0] = tempMemFloat[0], out[1] = tempMemFloat[1], out[2] = tempMemFloat[2], out;
  }
  set static(b) {
    this.engine.wasm._wl_physx_component_set_static(this._id, b);
  }
  get static() {
    return !!this.engine.wasm._wl_physx_component_get_static(this._id);
  }
  get translationOffset() {
    return this.getTranslationOffset();
  }
  set translationOffset(offset) {
    this.engine.wasm._wl_physx_component_set_offsetTranslation(this._id, offset[0], offset[1], offset[2]);
  }
  get rotationOffset() {
    return this.getRotationOffset();
  }
  set rotationOffset(offset) {
    this.engine.wasm._wl_physx_component_set_offsetRotation(this._id, offset[0], offset[1], offset[2], offset[3]);
  }
  set kinematic(b) {
    this.engine.wasm._wl_physx_component_set_kinematic(this._id, b);
  }
  get kinematic() {
    return !!this.engine.wasm._wl_physx_component_get_kinematic(this._id);
  }
  set gravity(b) {
    this.engine.wasm._wl_physx_component_set_gravity(this._id, b);
  }
  get gravity() {
    return !!this.engine.wasm._wl_physx_component_get_gravity(this._id);
  }
  set simulate(b) {
    this.engine.wasm._wl_physx_component_set_simulate(this._id, b);
  }
  get simulate() {
    return !!this.engine.wasm._wl_physx_component_get_simulate(this._id);
  }
  set allowSimulation(b) {
    this.engine.wasm._wl_physx_component_set_allowSimulation(this._id, b);
  }
  get allowSimulation() {
    return !!this.engine.wasm._wl_physx_component_get_allowSimulation(this._id);
  }
  set allowQuery(b) {
    this.engine.wasm._wl_physx_component_set_allowQuery(this._id, b);
  }
  get allowQuery() {
    return !!this.engine.wasm._wl_physx_component_get_allowQuery(this._id);
  }
  set trigger(b) {
    this.engine.wasm._wl_physx_component_set_trigger(this._id, b);
  }
  get trigger() {
    return !!this.engine.wasm._wl_physx_component_get_trigger(this._id);
  }
  set visualize(b) {
    this.engine.wasm._wl_physx_component_set_visualize(this._id, b);
  }
  get visualize() {
    return !!this.engine.wasm._wl_physx_component_get_visualize(this._id);
  }
  set shape(s) {
    this.engine.wasm._wl_physx_component_set_shape(this._id, s);
  }
  get shape() {
    return this.engine.wasm._wl_physx_component_get_shape(this._id);
  }
  set shapeData(d) {
    d == null || !isMeshShape(this.shape) || this.engine.wasm._wl_physx_component_set_shape_data(this._id, d.index);
  }
  get shapeData() {
    return isMeshShape(this.shape) ? { index: this.engine.wasm._wl_physx_component_get_shape_data(this._id) } : null;
  }
  set extents(e) {
    this.extents.set(e);
  }
  get extents() {
    let wasm = this.engine.wasm, ptr = wasm._wl_physx_component_get_extents(this._id);
    return new Float32Array(wasm.HEAPF32.buffer, ptr, 3);
  }
  get staticFriction() {
    return this.engine.wasm._wl_physx_component_get_staticFriction(this._id);
  }
  set staticFriction(v) {
    this.engine.wasm._wl_physx_component_set_staticFriction(this._id, v);
  }
  get dynamicFriction() {
    return this.engine.wasm._wl_physx_component_get_dynamicFriction(this._id);
  }
  set dynamicFriction(v) {
    this.engine.wasm._wl_physx_component_set_dynamicFriction(this._id, v);
  }
  get bounciness() {
    return this.engine.wasm._wl_physx_component_get_bounciness(this._id);
  }
  set bounciness(v) {
    this.engine.wasm._wl_physx_component_set_bounciness(this._id, v);
  }
  get linearDamping() {
    return this.engine.wasm._wl_physx_component_get_linearDamping(this._id);
  }
  set linearDamping(v) {
    this.engine.wasm._wl_physx_component_set_linearDamping(this._id, v);
  }
  get angularDamping() {
    return this.engine.wasm._wl_physx_component_get_angularDamping(this._id);
  }
  set angularDamping(v) {
    this.engine.wasm._wl_physx_component_set_angularDamping(this._id, v);
  }
  set linearVelocity(v) {
    this.engine.wasm._wl_physx_component_set_linearVelocity(this._id, v[0], v[1], v[2]);
  }
  get linearVelocity() {
    let wasm = this.engine.wasm;
    return wasm._wl_physx_component_get_linearVelocity(this._id, wasm._tempMem), new Float32Array(wasm.HEAPF32.buffer, wasm._tempMem, 3);
  }
  set angularVelocity(v) {
    this.engine.wasm._wl_physx_component_set_angularVelocity(this._id, v[0], v[1], v[2]);
  }
  get angularVelocity() {
    let wasm = this.engine.wasm;
    return wasm._wl_physx_component_get_angularVelocity(this._id, wasm._tempMem), new Float32Array(wasm.HEAPF32.buffer, wasm._tempMem, 3);
  }
  set groupsMask(flags) {
    this.engine.wasm._wl_physx_component_set_groupsMask(this._id, flags);
  }
  get groupsMask() {
    return this.engine.wasm._wl_physx_component_get_groupsMask(this._id);
  }
  set blocksMask(flags) {
    this.engine.wasm._wl_physx_component_set_blocksMask(this._id, flags);
  }
  get blocksMask() {
    return this.engine.wasm._wl_physx_component_get_blocksMask(this._id);
  }
  set linearLockAxis(lock) {
    this.engine.wasm._wl_physx_component_set_linearLockAxis(this._id, lock);
  }
  get linearLockAxis() {
    return this.engine.wasm._wl_physx_component_get_linearLockAxis(this._id);
  }
  set angularLockAxis(lock) {
    this.engine.wasm._wl_physx_component_set_angularLockAxis(this._id, lock);
  }
  get angularLockAxis() {
    return this.engine.wasm._wl_physx_component_get_angularLockAxis(this._id);
  }
  set mass(m) {
    this.engine.wasm._wl_physx_component_set_mass(this._id, m);
  }
  get mass() {
    return this.engine.wasm._wl_physx_component_get_mass(this._id);
  }
  set massSpaceInertiaTensor(v) {
    this.engine.wasm._wl_physx_component_set_massSpaceInertiaTensor(this._id, v[0], v[1], v[2]);
  }
  set massSpaceInteriaTensor(v) {
    this.massSpaceInertiaTensor = v;
  }
  set sleepOnActivate(flag) {
    this.engine.wasm._wl_physx_component_set_sleepOnActivate(this._id, flag);
  }
  get sleepOnActivate() {
    return !!this.engine.wasm._wl_physx_component_get_sleepOnActivate(this._id);
  }
  addForce(f, m = 0, localForce = false, p, local = false) {
    let wasm = this.engine.wasm;
    if (!p) {
      wasm._wl_physx_component_addForce(this._id, f[0], f[1], f[2], m, localForce);
      return;
    }
    wasm._wl_physx_component_addForceAt(this._id, f[0], f[1], f[2], m, localForce, p[0], p[1], p[2], local);
  }
  addTorque(f, m = 0) {
    this.engine.wasm._wl_physx_component_addTorque(this._id, f[0], f[1], f[2], m);
  }
  onCollision(callback) {
    return this.onCollisionWith(this, callback);
  }
  onCollisionWith(otherComp, callback) {
    let callbacks = this.scene._pxCallbacks;
    return callbacks.has(this._id) || callbacks.set(this._id, []), callbacks.get(this._id).push(callback), this.engine.wasm._wl_physx_component_addCallback(this._id, otherComp._id);
  }
  removeCollisionCallback(callbackId) {
    let r = this.engine.wasm._wl_physx_component_removeCallback(this._id, callbackId), callbacks = this.scene._pxCallbacks;
    r && callbacks.get(this._id).splice(-r);
  }
}, __publicField(_a11, "TypeName", "physx"), _a11);
__decorateClass([nativeProperty()], PhysXComponent.prototype, "static", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "translationOffset", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "rotationOffset", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "kinematic", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "gravity", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "simulate", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "allowSimulation", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "allowQuery", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "trigger", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "visualize", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "shape", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "shapeData", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "extents", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "staticFriction", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "dynamicFriction", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "bounciness", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "linearDamping", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "angularDamping", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "linearVelocity", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "angularVelocity", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "groupsMask", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "blocksMask", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "linearLockAxis", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "angularLockAxis", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "mass", 1), __decorateClass([nativeProperty()], PhysXComponent.prototype, "sleepOnActivate", 1);
var Physics = class {
  _hit;
  _engine;
  _rayHit;
  constructor(engine2) {
    this._engine = engine2;
    let wasm = engine2.wasm;
    this._rayHit = wasm._malloc(4 * (3 * 4 + 3 * 4 + 4 + 2) + 4), this._hit = new RayHit(engine2.scene, this._rayHit), wasm._wl_physx_set_collision_callback(wasm.addFunction((a, index, type, b) => {
      let physxA = this._engine.scene._components.wrapPhysx(a), physxB = this._engine.scene._components.wrapPhysx(b), callback = this._engine.scene._pxCallbacks.get(physxA._id)[index];
      callback(type, physxB);
    }, "viiii"));
  }
  rayCast(o, d, groupMask, maxDistance = 100) {
    let scene = this._engine.scene._index;
    return this._engine.wasm._wl_physx_ray_cast(scene, o[0], o[1], o[2], d[0], d[1], d[2], groupMask, maxDistance, this._rayHit), this._hit;
  }
  get engine() {
    return this._engine;
  }
};
var MeshIndexType = ((MeshIndexType2) => (MeshIndexType2[MeshIndexType2.UnsignedByte = 1] = "UnsignedByte", MeshIndexType2[MeshIndexType2.UnsignedShort = 2] = "UnsignedShort", MeshIndexType2[MeshIndexType2.UnsignedInt = 4] = "UnsignedInt", MeshIndexType2))(MeshIndexType || {});
var MeshSkinningType = ((MeshSkinningType2) => (MeshSkinningType2[MeshSkinningType2.None = 0] = "None", MeshSkinningType2[MeshSkinningType2.FourJoints = 1] = "FourJoints", MeshSkinningType2[MeshSkinningType2.EightJoints = 2] = "EightJoints", MeshSkinningType2))(MeshSkinningType || {});
var Mesh = class extends Resource {
  static getResourceType() {
    return 2;
  }
  constructor(engine2, params) {
    if (!isNumber(params)) {
      let mesh = engine2.meshes.create(params);
      return super(engine2, mesh._index), mesh;
    }
    super(engine2, params);
  }
  get vertexCount() {
    return this.engine.wasm._wl_mesh_get_vertexCount(this._id);
  }
  get indexData() {
    let wasm = this.engine.wasm, tempMem = wasm._tempMem, ptr = wasm._wl_mesh_get_indexData(this._id, tempMem, tempMem + 4);
    if (ptr === null)
      return null;
    let indexCount = wasm.HEAPU32[tempMem / 4];
    switch (wasm.HEAPU32[tempMem / 4 + 1]) {
      case 1:
        return new Uint8Array(wasm.HEAPU8.buffer, ptr, indexCount);
      case 2:
        return new Uint16Array(wasm.HEAPU16.buffer, ptr, indexCount);
      case 4:
        return new Uint32Array(wasm.HEAPU32.buffer, ptr, indexCount);
    }
    return null;
  }
  update() {
    this.engine.wasm._wl_mesh_update(this._id);
  }
  getBoundingSphere(out = new Float32Array(4)) {
    let wasm = this.engine.wasm;
    return this.engine.wasm._wl_mesh_get_boundingSphere(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out[3] = wasm._tempMemFloat[3], out;
  }
  attribute(attr) {
    if (typeof attr != "number")
      throw new TypeError("Expected number, but got " + typeof attr);
    let wasm = this.engine.wasm, tempMemUint32 = wasm._tempMemUint32;
    if (wasm._wl_mesh_get_attribute(this._id, attr, wasm._tempMem), tempMemUint32[0] == 255)
      return null;
    let arraySize = tempMemUint32[5];
    return new AttributeAccessor(this.engine, { attribute: tempMemUint32[0], offset: tempMemUint32[1], stride: tempMemUint32[2], formatSize: tempMemUint32[3], componentCount: tempMemUint32[4], arraySize: arraySize || 1, length: this.vertexCount, bufferType: attr !== 5 ? Float32Array : Uint16Array });
  }
  destroy() {
    this.engine.wasm._wl_mesh_destroy(this._id), this.engine.meshes._destroy(this);
  }
  toString() {
    return this.isDestroyed ? "Mesh(destroyed)" : `Mesh(${this._index})`;
  }
};
var AttributeAccessor = class {
  length = 0;
  _engine;
  _attribute = -1;
  _offset = 0;
  _stride = 0;
  _formatSize = 0;
  _componentCount = 0;
  _arraySize = 1;
  _bufferType;
  _tempBufferGetter;
  constructor(engine2, options) {
    this._engine = engine2, this._attribute = options.attribute, this._offset = options.offset, this._stride = options.stride, this._formatSize = options.formatSize, this._componentCount = options.componentCount, this._arraySize = options.arraySize, this._bufferType = options.bufferType, this.length = options.length;
    let wasm = this._engine.wasm;
    this._tempBufferGetter = this._bufferType === Float32Array ? wasm.getTempBufferF32.bind(wasm) : wasm.getTempBufferU16.bind(wasm);
  }
  createArray(count = 1) {
    return count = count > this.length ? this.length : count, new this._bufferType(count * this._componentCount * this._arraySize);
  }
  get(index, out = this.createArray()) {
    if (out.length % this._componentCount !== 0)
      throw new Error(`out.length, ${out.length} is not a multiple of the attribute vector components, ${this._componentCount}`);
    let componentCount = this._componentCount * this._arraySize, len2 = Math.min(out.length, componentCount * this.length), dest = this._tempBufferGetter(len2), elementSize = this._bufferType.BYTES_PER_ELEMENT, destSize = elementSize * len2, srcFormatSize = this._formatSize * this._arraySize, destFormatSize = this._componentCount * elementSize * this._arraySize;
    this.engine.wasm._wl_mesh_get_attribute_values(this._attribute, srcFormatSize, this._offset + index * this._stride, this._stride, destFormatSize, dest.byteOffset, destSize);
    for (let i = 0; i < len2; ++i)
      out[i] = dest[i];
    return out;
  }
  set(i, v) {
    if (v.length % this._componentCount !== 0)
      throw new Error(`out.length, ${v.length} is not a multiple of the attribute vector components, ${this._componentCount}`);
    let componentCount = this._componentCount * this._arraySize, len2 = Math.min(v.length, componentCount * this.length), elementSize = this._bufferType.BYTES_PER_ELEMENT, srcSize = elementSize * len2, srcFormatSize = componentCount * elementSize, destFormatSize = this._formatSize * this._arraySize, wasm = this.engine.wasm;
    if (v.buffer != wasm.HEAPU8.buffer) {
      let dest = this._tempBufferGetter(len2);
      dest.set(v), v = dest;
    }
    return wasm._wl_mesh_set_attribute_values(this._attribute, srcFormatSize, v.byteOffset, srcSize, destFormatSize, this._offset + i * this._stride, this._stride), this;
  }
  get engine() {
    return this._engine;
  }
};
var Font = class extends Resource {
  static getResourceType() {
    return 5;
  }
  get emHeight() {
    return this.engine.wasm._wl_font_get_emHeight(this._id);
  }
  get capHeight() {
    return this.engine.wasm._wl_font_get_capHeight(this._id);
  }
  get xHeight() {
    return this.engine.wasm._wl_font_get_xHeight(this._id);
  }
  get outlineSize() {
    return this.engine.wasm._wl_font_get_outlineSize(this._id);
  }
};
var ParticleEffect = class extends Resource {
  static getResourceType() {
    return 6;
  }
  get maxCount() {
    return this.engine.wasm._wl_particleEffect_get_maxCount(this._id);
  }
  destroy() {
    this.engine.wasm._wl_particleEffect_destroy(this._id), this.engine.particleEffects._destroy(this);
  }
  toString() {
    return this.isDestroyed ? "ParticleEffect(destroyed)" : `ParticleEffect(${this._index})`;
  }
};
var Pipeline = class extends Resource {
  static getResourceType() {
    return 9;
  }
  onPreRender = new Emitter();
  onPostRender = new Emitter();
  get name() {
    return this.engine.wasm.UTF8ToString(this.engine.wasm._wl_pipeline_get_name(this._index));
  }
  get webglProgram() {
    let wasm = this.engine.wasm;
    return wasm.GL.programs[wasm._wl_pipeline_get_api_object(this._index)] ?? null;
  }
  set renderHooks(v) {
    this.engine.wasm._wl_pipeline_set_enableRendererHooks(this._index, v);
  }
  get renderHooks() {
    return this.engine.wasm._wl_pipeline_get_enableRendererHooks(this._index);
  }
};
var ProbeVolumeScenario = class extends Resource {
  static getResourceType() {
    return 7;
  }
  get loaded() {
    return !!this.engine.wasm._wl_probeVolumeScenario_loaded(this._index);
  }
};
var temp2d = null;
var Texture = class extends Resource {
  static getResourceType() {
    return 3;
  }
  constructor(engine2, param) {
    if (isImageLike(param)) {
      let texture = engine2.textures.create(param);
      return super(engine2, texture._index), texture;
    }
    super(engine2, param);
  }
  get valid() {
    return !this.isDestroyed && this.width !== 0 && this.height !== 0;
  }
  get id() {
    return this.index;
  }
  update() {
    let image = this._imageIndex;
    !this.valid || !image || this.engine.wasm._wl_image_markDirty(image);
  }
  get width() {
    let wasm = this.engine.wasm;
    return wasm._wl_image_size(this._imageIndex, wasm._tempMem), wasm._tempMemUint32[0];
  }
  get height() {
    let wasm = this.engine.wasm;
    return wasm._wl_image_size(this._imageIndex, wasm._tempMem), wasm._tempMemUint32[1];
  }
  get htmlElement() {
    let image = this._imageIndex;
    if (!image)
      return null;
    let wasm = this.engine.wasm, jsImageIndex = wasm._wl_image_get_jsImage_index(image);
    return wasm._images[jsImageIndex];
  }
  updateSubImage(srcX, srcY, srcWidth, srcHeight, dstX = srcX, dstY = srcY, content) {
    if (this.isDestroyed)
      return false;
    let image = this._imageIndex;
    if (!image)
      return false;
    let wasm = this.engine.wasm;
    wasm._wl_image_borderPadding(image) && this.engine.log.warn(0, "Image created with border padding should be updated using Texture.update(), or visual results might be unexpected. Create a texture without border padding using engine.textures.create(image, {border: false})");
    let img = content ?? this.htmlElement;
    if (!img)
      return false;
    let isImageBitmap = img instanceof ImageBitmap, flipY = !isImageBitmap;
    if (srcX || srcY) {
      if (img instanceof ImageData)
        throw new Error("Texture.updateSubImage(): ImageData does not support non-zero srcX/srcY offsets.");
      if (!temp2d) {
        let canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
        if (!ctx)
          throw new Error("Texture.updateSubImage(): Failed to obtain CanvasRenderingContext2D.");
        temp2d = { canvas, ctx };
      }
      temp2d.canvas.width = srcWidth, temp2d.canvas.height = srcHeight, temp2d.ctx.drawImage(img, srcX, isImageBitmap ? img.height - srcY - srcHeight : srcY, srcWidth, srcHeight, 0, 0, srcWidth, srcHeight), img = temp2d.canvas;
    }
    wasm._images[0] = img;
    let width = srcWidth - Math.max(srcWidth + dstX - this.width, 0), height = srcHeight - Math.max(srcHeight + dstY - this.height, 0), dstReversedY = this.height - dstY - height, ret = wasm._wl_renderer_updateImage(image, 0, width, height, dstX, dstReversedY, flipY);
    return wasm._images[0] = null, !!ret;
  }
  destroy() {
    let wasm = this.engine.wasm, imageIndex = this._imageIndex, jsImageIndex = wasm._wl_image_get_jsImage_index(imageIndex);
    if (jsImageIndex) {
      let img = wasm._images[jsImageIndex];
      img instanceof ImageBitmap && img.close(), wasm._images[jsImageIndex] = null;
    }
    wasm._wl_image_destroy(imageIndex), wasm._wl_texture_destroy(this._id), this.engine.textures._destroy(this);
  }
  toString() {
    return this.isDestroyed ? "Texture(destroyed)" : `Texture(${this._index})`;
  }
  get _imageIndex() {
    return this.engine.wasm._wl_texture_get_image_index(this._id);
  }
};
var Animation2 = class extends SceneResource {
  constructor(host = WL, index) {
    let scene = host instanceof Prefab ? host : host.scene;
    super(scene, index);
  }
  get duration() {
    return this.engine.wasm._wl_animation_get_duration(this._id);
  }
  get trackCount() {
    return this.engine.wasm._wl_animation_get_trackCount(this._id);
  }
  retarget(newTargets) {
    let wasm = this.engine.wasm;
    if (newTargets instanceof Skin) {
      let index2 = wasm._wl_animation_retargetToSkin(this._id, newTargets._id);
      return this._scene.animations.wrap(index2);
    }
    if (newTargets.length != this.trackCount)
      throw Error("Expected " + this.trackCount.toString() + " targets, but got " + newTargets.length.toString());
    let ptr = wasm._malloc(2 * newTargets.length);
    for (let i = 0; i < newTargets.length; ++i) {
      let object3d = newTargets[i];
      this.scene.assertOrigin(object3d), wasm.HEAPU16[(ptr >>> 1) + i] = newTargets[i].objectId;
    }
    let index = wasm._wl_animation_retarget(this._id, ptr);
    return wasm._free(ptr), this._scene.animations.wrap(index);
  }
  toString() {
    return this.isDestroyed ? "Animation(destroyed)" : `Animation(${this._index})`;
  }
};
var AnimationGraph = class extends SceneResource {
  setPlaybackSpeed(samplerIndex, speed) {
    this.engine.wasm._wl_animationGraph_sampler_set_playbackSpeed(this._id, samplerIndex, speed);
  }
  toString() {
    return this.isDestroyed ? "AnimationGraph(destroyed)" : `AnimationGraph(${this._index})`;
  }
};
var Object3D2 = class {
  _id = -1;
  _localId = -1;
  _scene;
  _engine;
  constructor(scene, id) {
    scene = scene instanceof Prefab ? scene : scene.scene, this._localId = id, this._id = scene._index << 22 | id, this._scene = scene, this._engine = scene.engine;
  }
  get name() {
    let wasm = this._engine.wasm;
    return wasm.UTF8ToString(wasm._wl_object_name(this._id));
  }
  set name(newName) {
    let wasm = this._engine.wasm;
    wasm._wl_object_set_name(this._id, wasm.tempUTF8(newName));
  }
  get parent() {
    let p = this._engine.wasm._wl_object_parent(this._id);
    return p === 0 ? null : this._scene.wrap(p);
  }
  get children() {
    return this.getChildren();
  }
  get childrenCount() {
    return this._engine.wasm._wl_object_get_children_count(this._id);
  }
  set parent(newParent) {
    if (this.markedDestroyed) {
      let strThis = this.toString(), strParent = newParent || "root";
      throw new Error(`Failed to attach ${strThis} to ${strParent}. ${strThis} is marked as destroyed.`);
    } else if (newParent?.markedDestroyed) {
      let strParent = newParent.toString();
      throw new Error(`Failed to attach ${this} to ${strParent}. ${strParent} is marked as destroyed.`);
    }
    this.scene.assertOrigin(newParent), this._engine.wasm._wl_object_set_parent(this._id, newParent == null ? 0 : newParent._id);
  }
  get objectId() {
    return this._localId;
  }
  get scene() {
    return this._scene;
  }
  get engine() {
    return this._engine;
  }
  addChild() {
    let objectId = this.engine.wasm._wl_scene_add_object(this.scene._index, this._id);
    return this.scene.wrap(objectId);
  }
  clone(parent = null) {
    this.scene.assertOrigin(parent);
    let id = this._engine.wasm._wl_object_clone(this._id, parent ? parent._id : 0);
    return this._scene.wrap(id);
  }
  getChildren(out = new Array(this.childrenCount)) {
    let childrenCount = this.childrenCount;
    if (childrenCount === 0)
      return out;
    let wasm = this._engine.wasm;
    wasm.requireTempMem(childrenCount * 2), this._engine.wasm._wl_object_get_children(this._id, wasm._tempMem, wasm._tempMemSize >> 1);
    for (let i = 0; i < childrenCount; ++i)
      out[i] = this._scene.wrap(wasm._tempMemUint16[i]);
    return out;
  }
  resetTransform() {
    return this._engine.wasm._wl_object_reset_translation_rotation(this._id), this._engine.wasm._wl_object_reset_scaling(this._id), this;
  }
  resetPositionRotation() {
    return this._engine.wasm._wl_object_reset_translation_rotation(this._id), this;
  }
  resetTranslationRotation() {
    return this.resetPositionRotation();
  }
  resetRotation() {
    return this._engine.wasm._wl_object_reset_rotation(this._id), this;
  }
  resetPosition() {
    return this._engine.wasm._wl_object_reset_translation(this._id), this;
  }
  resetTranslation() {
    return this.resetPosition();
  }
  resetScaling() {
    return this._engine.wasm._wl_object_reset_scaling(this._id), this;
  }
  translate(v) {
    return this.translateLocal(v);
  }
  translateLocal(v) {
    return this._engine.wasm._wl_object_translate(this._id, v[0], v[1], v[2]), this;
  }
  translateObject(v) {
    return this._engine.wasm._wl_object_translate_obj(this._id, v[0], v[1], v[2]), this;
  }
  translateWorld(v) {
    return this._engine.wasm._wl_object_translate_world(this._id, v[0], v[1], v[2]), this;
  }
  rotateAxisAngleDeg(a, d) {
    return this.rotateAxisAngleDegLocal(a, d), this;
  }
  rotateAxisAngleDegLocal(a, d) {
    return this._engine.wasm._wl_object_rotate_axis_angle(this._id, a[0], a[1], a[2], d), this;
  }
  rotateAxisAngleRad(a, d) {
    return this.rotateAxisAngleRadLocal(a, d);
  }
  rotateAxisAngleRadLocal(a, d) {
    return this._engine.wasm._wl_object_rotate_axis_angle_rad(this._id, a[0], a[1], a[2], d), this;
  }
  rotateAxisAngleDegObject(a, d) {
    return this._engine.wasm._wl_object_rotate_axis_angle_obj(this._id, a[0], a[1], a[2], d), this;
  }
  rotateAxisAngleRadObject(a, d) {
    return this._engine.wasm._wl_object_rotate_axis_angle_rad_obj(this._id, a[0], a[1], a[2], d), this;
  }
  rotate(q) {
    return this.rotateLocal(q), this;
  }
  rotateLocal(q) {
    return this._engine.wasm._wl_object_rotate_quat(this._id, q[0], q[1], q[2], q[3]), this;
  }
  rotateObject(q) {
    return this._engine.wasm._wl_object_rotate_quat_obj(this._id, q[0], q[1], q[2], q[3]), this;
  }
  scale(v) {
    return this.scaleLocal(v), this;
  }
  scaleLocal(v) {
    return this._engine.wasm._wl_object_scale(this._id, v[0], v[1], v[2]), this;
  }
  getPositionLocal(out = new Float32Array(3)) {
    let wasm = this._engine.wasm;
    return wasm._wl_object_get_translation_local(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  getTranslationLocal(out = new Float32Array(3)) {
    return this.getPositionLocal(out);
  }
  getPositionWorld(out = new Float32Array(3)) {
    let wasm = this._engine.wasm;
    return wasm._wl_object_get_translation_world(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  getTranslationWorld(out = new Float32Array(3)) {
    return this.getPositionWorld(out);
  }
  setPositionLocal(v) {
    return this._engine.wasm._wl_object_set_translation_local(this._id, v[0], v[1], v[2]), this;
  }
  setTranslationLocal(v) {
    return this.setPositionLocal(v);
  }
  setPositionWorld(v) {
    return this._engine.wasm._wl_object_set_translation_world(this._id, v[0], v[1], v[2]), this;
  }
  setTranslationWorld(v) {
    return this.setPositionWorld(v);
  }
  getScalingLocal(out = new Float32Array(3)) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_scaling_local(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out;
  }
  setScalingLocal(v) {
    return this._engine.wasm._wl_object_set_scaling_local(this._id, v[0], v[1], v[2]), this;
  }
  getScalingWorld(out = new Float32Array(3)) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_scaling_world(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out;
  }
  setScalingWorld(v) {
    return this._engine.wasm._wl_object_set_scaling_world(this._id, v[0], v[1], v[2]), this;
  }
  getRotationLocal(out = new Float32Array(4)) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_trans_local(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out[3] = wasm.HEAPF32[ptr + 3], out;
  }
  setRotationLocal(v) {
    return this._engine.wasm._wl_object_set_rotation_local(this._id, v[0], v[1], v[2], v[3]), this;
  }
  getRotationWorld(out = new Float32Array(4)) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_trans_world(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out[3] = wasm.HEAPF32[ptr + 3], out;
  }
  setRotationWorld(v) {
    return this._engine.wasm._wl_object_set_rotation_world(this._id, v[0], v[1], v[2], v[3]), this;
  }
  getTransformLocal(out = new Float32Array(8)) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_trans_local(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out[3] = wasm.HEAPF32[ptr + 3], out[4] = wasm.HEAPF32[ptr + 4], out[5] = wasm.HEAPF32[ptr + 5], out[6] = wasm.HEAPF32[ptr + 6], out[7] = wasm.HEAPF32[ptr + 7], out;
  }
  setTransformLocal(v) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_trans_local(this._id) / 4;
    return wasm.HEAPF32[ptr] = v[0], wasm.HEAPF32[ptr + 1] = v[1], wasm.HEAPF32[ptr + 2] = v[2], wasm.HEAPF32[ptr + 3] = v[3], wasm.HEAPF32[ptr + 4] = v[4], wasm.HEAPF32[ptr + 5] = v[5], wasm.HEAPF32[ptr + 6] = v[6], wasm.HEAPF32[ptr + 7] = v[7], this.setDirty(), this;
  }
  getTransformWorld(out = new Float32Array(8)) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_trans_world(this._id) / 4;
    return out[0] = wasm.HEAPF32[ptr], out[1] = wasm.HEAPF32[ptr + 1], out[2] = wasm.HEAPF32[ptr + 2], out[3] = wasm.HEAPF32[ptr + 3], out[4] = wasm.HEAPF32[ptr + 4], out[5] = wasm.HEAPF32[ptr + 5], out[6] = wasm.HEAPF32[ptr + 6], out[7] = wasm.HEAPF32[ptr + 7], out;
  }
  setTransformWorld(v) {
    let wasm = this._engine.wasm, ptr = wasm._wl_object_trans_world(this._id) / 4;
    return wasm.HEAPF32[ptr] = v[0], wasm.HEAPF32[ptr + 1] = v[1], wasm.HEAPF32[ptr + 2] = v[2], wasm.HEAPF32[ptr + 3] = v[3], wasm.HEAPF32[ptr + 4] = v[4], wasm.HEAPF32[ptr + 5] = v[5], wasm.HEAPF32[ptr + 6] = v[6], wasm.HEAPF32[ptr + 7] = v[7], this._engine.wasm._wl_object_trans_world_to_local(this._id), this;
  }
  get transformLocal() {
    let wasm = this._engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_object_trans_local(this._id), 8);
  }
  set transformLocal(t) {
    this.transformLocal.set(t), this.setDirty();
  }
  get transformWorld() {
    let wasm = this._engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_object_trans_world(this._id), 8);
  }
  set transformWorld(t) {
    this.transformWorld.set(t), this._engine.wasm._wl_object_trans_world_to_local(this._id);
  }
  get scalingLocal() {
    let wasm = this._engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_object_scaling_local(this._id), 3);
  }
  set scalingLocal(s) {
    this.scalingLocal.set(s), this.setDirty();
  }
  get scalingWorld() {
    let wasm = this._engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_object_scaling_world(this._id), 3);
  }
  set scalingWorld(s) {
    this.scalingWorld.set(s), this._engine.wasm._wl_object_scaling_world_to_local(this._id);
  }
  get rotationLocal() {
    return this.transformLocal.subarray(0, 4);
  }
  get rotationWorld() {
    return this.transformWorld.subarray(0, 4);
  }
  set rotationLocal(r) {
    this._engine.wasm._wl_object_set_rotation_local(this._id, r[0], r[1], r[2], r[3]);
  }
  set rotationWorld(r) {
    this._engine.wasm._wl_object_set_rotation_world(this._id, r[0], r[1], r[2], r[3]);
  }
  getForward(out) {
    return this.getForwardWorld(out);
  }
  getForwardWorld(out) {
    return out[0] = 0, out[1] = 0, out[2] = -1, this.transformVectorWorld(out), out;
  }
  getUp(out) {
    return this.getUpWorld(out);
  }
  getUpWorld(out) {
    return out[0] = 0, out[1] = 1, out[2] = 0, this.transformVectorWorld(out), out;
  }
  getRight(out) {
    return this.getRightWorld(out);
  }
  getRightWorld(out) {
    return out[0] = 1, out[1] = 0, out[2] = 0, this.transformVectorWorld(out), out;
  }
  transformVectorWorld(out, v = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = v[0], wasm._tempMemFloat[1] = v[1], wasm._tempMemFloat[2] = v[2], wasm._wl_object_transformVectorWorld(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformVectorLocal(out, v = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = v[0], wasm._tempMemFloat[1] = v[1], wasm._tempMemFloat[2] = v[2], wasm._wl_object_transformVectorLocal(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformPointWorld(out, p = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = p[0], wasm._tempMemFloat[1] = p[1], wasm._tempMemFloat[2] = p[2], wasm._wl_object_transformPointWorld(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformPointLocal(out, p = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = p[0], wasm._tempMemFloat[1] = p[1], wasm._tempMemFloat[2] = p[2], wasm._wl_object_transformPointLocal(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformVectorInverseWorld(out, v = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = v[0], wasm._tempMemFloat[1] = v[1], wasm._tempMemFloat[2] = v[2], wasm._wl_object_transformVectorInverseWorld(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformVectorInverseLocal(out, v = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = v[0], wasm._tempMemFloat[1] = v[1], wasm._tempMemFloat[2] = v[2], wasm._wl_object_transformVectorInverseLocal(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformPointInverseWorld(out, p = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat[0] = p[0], wasm._tempMemFloat[1] = p[1], wasm._tempMemFloat[2] = p[2], wasm._wl_object_transformPointInverseWorld(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  transformPointInverseLocal(out, p = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat.set(p), wasm._wl_object_transformPointInverseLocal(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  toWorldSpaceTransform(out, q = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat.set(q), wasm._wl_object_toWorldSpaceTransform(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out[3] = wasm._tempMemFloat[3], out[4] = wasm._tempMemFloat[4], out[5] = wasm._tempMemFloat[5], out[6] = wasm._tempMemFloat[6], out[7] = wasm._tempMemFloat[7], out;
  }
  toLocalSpaceTransform(out, q = out) {
    let p = this.parent;
    return p ? (p.toObjectSpaceTransform(out, q), out) : (out !== q && (out[0] = q[0], out[1] = q[1], out[2] = q[2], out[3] = q[3], out[4] = q[4], out[5] = q[5], out[6] = q[6], out[7] = q[7]), out);
  }
  toObjectSpaceTransform(out, q = out) {
    let wasm = this._engine.wasm;
    return wasm._tempMemFloat.set(q), wasm._wl_object_toObjectSpaceTransform(this._id, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out[3] = wasm._tempMemFloat[3], out[4] = wasm._tempMemFloat[4], out[5] = wasm._tempMemFloat[5], out[6] = wasm._tempMemFloat[6], out[7] = wasm._tempMemFloat[7], out;
  }
  lookAt(p, up = UP_VECTOR) {
    return this._engine.wasm._wl_object_lookAt(this._id, p[0], p[1], p[2], up[0], up[1], up[2]), this;
  }
  destroy() {
    this._id < 0 || this.engine.wasm._wl_object_remove(this._id);
  }
  setDirty() {
    this._engine.wasm._wl_object_set_dirty(this._id);
  }
  set active(b) {
    let comps = this.getComponents();
    for (let c of comps)
      c.active = b;
  }
  getComponent(typeOrClass, index = 0) {
    let wasm = this._engine.wasm, type = isString(typeOrClass) ? typeOrClass : typeOrClass.TypeName, scene = this._scene, componentType = wasm._wl_scene_get_component_manager_index(scene._index, wasm.tempUTF8(type));
    if (componentType < 0) {
      let typeIndex = wasm._componentTypeIndices[type];
      if (typeIndex === void 0)
        return null;
      let jsIndex = wasm._wl_get_js_component_index(this._id, typeIndex, index);
      if (jsIndex < 0)
        return null;
      let component = this._scene._jsComponents[jsIndex];
      return component.constructor !== BrokenComponent ? component : null;
    }
    let componentId = wasm._wl_get_component_id(this._id, componentType, index);
    return scene._components.wrapNative(componentType, componentId);
  }
  getComponents(typeOrClass) {
    let wasm = this._engine.wasm, scene = this._scene, manager = null, type = null;
    if (typeOrClass) {
      type = isString(typeOrClass) ? typeOrClass : typeOrClass.TypeName;
      let nativeManager = scene._components.getNativeManager(type);
      manager = nativeManager !== null ? nativeManager : scene._components.js;
    }
    let components = [], maxComps = Math.floor(wasm._tempMemSize / 3 * 2), componentsCount = wasm._wl_object_get_components(this._id, wasm._tempMem, maxComps), offset = 2 * componentsCount;
    wasm._wl_object_get_component_types(this._id, wasm._tempMem + offset, maxComps);
    for (let i = 0; i < componentsCount; ++i) {
      let t = wasm._tempMemUint8[i + offset], componentId = wasm._tempMemUint16[i];
      if (manager !== null && t !== manager)
        continue;
      let comp = this._scene._components.wrapAny(t, componentId);
      comp && (type && type !== comp.constructor.TypeName || components.push(comp));
    }
    return components;
  }
  addComponent(typeOrClass, params) {
    if (this.markedDestroyed)
      throw new Error(`Failed to add component. ${this} is marked as destroyed.`);
    let wasm = this._engine.wasm, type = isString(typeOrClass) ? typeOrClass : typeOrClass.TypeName, nativeManager = this._scene._components.getNativeManager(type), isNative = nativeManager !== null, manager = isNative ? nativeManager : this._scene._components.js, componentId = -1;
    if (isNative)
      componentId = wasm._wl_object_add_component(this._id, manager);
    else {
      if (!(type in wasm._componentTypeIndices))
        throw new TypeError("Unknown component type '" + type + "'");
      componentId = wasm._wl_object_add_js_component(this._id, wasm._componentTypeIndices[type]);
    }
    let component = this._scene._components.wrapAny(manager, componentId);
    return params !== void 0 && component.copy(params), isNative || component._triggerInit(), (!params || !("active" in params && !params.active)) && (component.active = true), component;
  }
  findByName(name, recursive = false) {
    return recursive ? this.findByNameRecursive(name) : this.findByNameDirect(name);
  }
  findByNameDirect(name) {
    let wasm = this._engine.wasm, id = this._id, maxCount = (wasm._tempMemSize >> 2) - 2, buffer = wasm._tempMemUint16;
    buffer[maxCount] = 0, buffer[maxCount + 1] = 0;
    let bufferPtr = wasm._tempMem, indexPtr = bufferPtr + maxCount * 2, childCountPtr = bufferPtr + maxCount * 2 + 2, namePtr = wasm.tempUTF8(name, (maxCount + 2) * 2), result = [], read = 0;
    for (; read = wasm._wl_object_findByName(id, namePtr, indexPtr, childCountPtr, bufferPtr, maxCount); )
      for (let i = 0; i < read; ++i)
        result.push(this._scene.wrap(buffer[i]));
    return result;
  }
  findByNameRecursive(name) {
    let wasm = this._engine.wasm, id = this._id, maxCount = (wasm._tempMemSize >> 2) - 1, buffer = wasm._tempMemUint16;
    buffer[maxCount] = 0;
    let bufferPtr = wasm._tempMem, indexPtr = bufferPtr + maxCount * 2, namePtr = wasm.tempUTF8(name, (maxCount + 1) * 2), read = 0, result = [];
    for (; read = wasm._wl_object_findByNameRecursive(id, namePtr, indexPtr, bufferPtr, maxCount); )
      for (let i = 0; i < read; ++i)
        result.push(this._scene.wrap(buffer[i]));
    return result;
  }
  get changed() {
    return !!this._engine.wasm._wl_object_is_changed(this._id);
  }
  get isDestroyed() {
    return this._id < 0;
  }
  get markedDestroyed() {
    return !!this.engine.wasm._wl_object_markedDestroyed(this._id);
  }
  equals(otherObject) {
    return otherObject ? this._id == otherObject._id : false;
  }
  toString() {
    return this.isDestroyed ? "Object3D(destroyed)" : `Object3D('${this.name}', ${this._localId})`;
  }
};
var Skin = class extends SceneResource {
  get jointCount() {
    return this.engine.wasm._wl_skin_get_joint_count(this._id);
  }
  get jointIds() {
    let wasm = this.engine.wasm;
    return new Uint16Array(wasm.HEAPU16.buffer, wasm._wl_skin_joint_ids(this._id), this.jointCount);
  }
  get inverseBindTransforms() {
    let wasm = this.engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_skin_inverse_bind_transforms(this._id), 8 * this.jointCount);
  }
  get inverseBindScalings() {
    let wasm = this.engine.wasm;
    return new Float32Array(wasm.HEAPF32.buffer, wasm._wl_skin_inverse_bind_scalings(this._id), 3 * this.jointCount);
  }
};
var MorphTargets = class extends Resource {
  static getResourceType() {
    return 4;
  }
  get count() {
    return this.engine.wasm._wl_morph_targets_get_target_count(this._id);
  }
  getTargetName(target) {
    if (target >= this.count)
      throw new Error(`Index ${target} is out of bounds for ${this.count} targets`);
    let wasm = this.engine.wasm;
    return wasm.UTF8ToString(wasm._wl_morph_targets_get_target_name(this._id, target));
  }
  getTargetIndex(name) {
    let wasm = this.engine.wasm, index = wasm._wl_morph_targets_get_target_index(this._id, wasm.tempUTF8(name));
    if (index === -1)
      throw Error(`Missing target '${name}'`);
    return index;
  }
};
var RayHit = class {
  _scene;
  _ptr;
  constructor(scene, ptr) {
    if (ptr & 3)
      throw new Error("Misaligned pointer: please report a bug");
    this._scene = scene, this._ptr = ptr;
  }
  getLocations(out) {
    out = out ?? Array.from({ length: this.hitCount }, () => new Float32Array(3));
    let wasm = this.engine.wasm, alignedPtr = this._ptr / 4;
    for (let i = 0; i < this.hitCount; ++i) {
      let locationPtr = alignedPtr + 3 * i;
      out[i][0] = wasm.HEAPF32[locationPtr], out[i][1] = wasm.HEAPF32[locationPtr + 1], out[i][2] = wasm.HEAPF32[locationPtr + 2];
    }
    return out;
  }
  getNormals(out) {
    out = out ?? Array.from({ length: this.hitCount }, () => new Float32Array(3));
    let wasm = this.engine.wasm, alignedPtr = (this._ptr + 48) / 4;
    for (let i = 0; i < this.hitCount; ++i) {
      let normalPtr = alignedPtr + 3 * i;
      out[i][0] = wasm.HEAPF32[normalPtr], out[i][1] = wasm.HEAPF32[normalPtr + 1], out[i][2] = wasm.HEAPF32[normalPtr + 2];
    }
    return out;
  }
  getDistances(out = new Float32Array(this.hitCount)) {
    let wasm = this.engine.wasm, alignedPtr = (this._ptr + 48 * 2) / 4;
    for (let i = 0; i < this.hitCount; ++i) {
      let distancePtr = alignedPtr + i;
      out[i] = wasm.HEAPF32[distancePtr];
    }
    return out;
  }
  getObjects(out = new Array(this.hitCount)) {
    let HEAPU16 = this.engine.wasm.HEAPU16, alignedPtr = this._ptr + (48 * 2 + 16) >> 1;
    for (let i = 0; i < this.hitCount; ++i)
      out[i] = this._scene.wrap(HEAPU16[alignedPtr + i]);
    return out;
  }
  get engine() {
    return this._scene.engine;
  }
  get locations() {
    return this.getLocations();
  }
  get normals() {
    return this.getNormals();
  }
  get distances() {
    return this.getDistances();
  }
  get objects() {
    let objects = [null, null, null, null];
    return this.getObjects(objects);
  }
  get hitCount() {
    return Math.min(this.engine.wasm.HEAPU32[this._ptr / 4 + 30], 4);
  }
};
var I18N = class {
  onLanguageChanged = new Emitter();
  _engine;
  _prevLanguageIndex = -1;
  constructor(engine2) {
    this._engine = engine2;
  }
  set language(code) {
    this.setLanguage(code);
  }
  get language() {
    let wasm = this._engine.wasm, code = wasm._wl_i18n_currentLanguage();
    return code === 0 ? null : wasm.UTF8ToString(code);
  }
  get currentIndex() {
    return this._engine.wasm._wl_i18n_currentLanguageIndex();
  }
  get previousIndex() {
    return this._prevLanguageIndex;
  }
  async setLanguage(code) {
    if (code == null)
      return Promise.resolve(this.currentIndex);
    let wasm = this._engine.wasm;
    this._prevLanguageIndex = this.currentIndex, wasm._wl_i18n_setLanguage(wasm.tempUTF8(code));
    let scene = this.engine.scene, filename = wasm.UTF8ToString(wasm._wl_i18n_languageFile(this.currentIndex)), url = `${scene.baseURL}/locale/${filename}`;
    return await this.engine._loadResourcesBin(url), this.onLanguageChanged.notify(this._prevLanguageIndex, this.currentIndex), this.currentIndex;
  }
  translate(term) {
    let wasm = this._engine.wasm, translation = wasm._wl_i18n_translate(wasm.tempUTF8(term));
    return translation === 0 ? null : wasm.UTF8ToString(translation);
  }
  languageCount() {
    return this._engine.wasm._wl_i18n_languageCount();
  }
  languageIndex(code) {
    let wasm = this._engine.wasm;
    return wasm._wl_i18n_languageIndex(wasm.tempUTF8(code));
  }
  languageCode(index) {
    let wasm = this._engine.wasm, code = wasm._wl_i18n_languageCode(index);
    return code === 0 ? null : wasm.UTF8ToString(code);
  }
  languageName(index) {
    let wasm = this._engine.wasm, name = wasm._wl_i18n_languageName(index);
    return name === 0 ? null : wasm.UTF8ToString(name);
  }
  get engine() {
    return this._engine;
  }
};
var Environment = class {
  _scene;
  constructor(scene) {
    this._scene = scene;
  }
  requestBake() {
    let scene = this._scene;
    scene.engine.wasm._wl_scene_environment_bake(scene._index);
  }
  get intensity() {
    return this._scene.engine.wasm._wl_scene_environment_get_intensity(this._scene._index);
  }
  set intensity(intensity) {
    this._scene.engine.wasm._wl_scene_environment_set_intensity(this._scene._index, intensity);
  }
  getTint(out = new Float32Array(3)) {
    let wasm = this._scene.engine.wasm;
    return wasm._wl_scene_environment_get_tint(this._scene._index, wasm._tempMem), out[0] = wasm._tempMemFloat[0], out[1] = wasm._tempMemFloat[1], out[2] = wasm._tempMemFloat[2], out;
  }
  get tint() {
    return this.getTint();
  }
  setTint(v) {
    this._scene.engine.wasm._wl_scene_environment_set_tint(this._scene._index, v[0], v[1], v[2]);
  }
  set tint(v) {
    this.setTint(v);
  }
  getCoefficients(out = new Float32Array(3 * 9)) {
    let wasm = this._scene.engine.wasm;
    wasm.requireTempMem(3 * 9 * 4), wasm._wl_scene_environment_get_coefficients(this._scene._index, wasm._tempMem);
    for (let i = 0; i < 3 * 9; ++i)
      out[i] = wasm._tempMemFloat[i];
    return out;
  }
  get coefficients() {
    return this.getCoefficients();
  }
  setCoefficients(v) {
    let count = v.length / 3;
    count > 9 ? count = 9 : count > 4 && count < 9 ? count = 4 : count > 1 && count < 4 && (count = 1);
    let wasm = this._scene.engine.wasm;
    wasm._tempMemFloat.set(v), wasm._wl_scene_environment_set_coefficients(this._scene._index, wasm._tempMem, count);
  }
  set coefficients(v) {
    this.setCoefficients(v);
  }
};
var SSAO = class {
  _scene;
  constructor(scene) {
    this._scene = scene;
  }
  get enabled() {
    return !!this._scene.engine.wasm._wl_scene_ssao_get_enabled(this._scene._index);
  }
  set enabled(value) {
    this._scene.engine.wasm._wl_scene_ssao_set_enabled(this._scene._index, value);
  }
  get radius() {
    return this._scene.engine.wasm._wl_scene_ssao_get_radius(this._scene._index);
  }
  set radius(value) {
    this._scene.engine.wasm._wl_scene_ssao_set_radius(this._scene._index, value);
  }
  get intensity() {
    return this._scene.engine.wasm._wl_scene_ssao_get_intensity(this._scene._index);
  }
  set intensity(value) {
    this._scene.engine.wasm._wl_scene_ssao_set_intensity(this._scene._index, value);
  }
};
var AudioClip = class extends Resource {
  static getResourceType() {
    return 8;
  }
  get source() {
    let wasm = this.engine.wasm, ptr = wasm._wl_audioClip_source(this._id);
    return wasm.UTF8ToString(ptr);
  }
};
var version = "1.6.1";
var matches = version.match(/([0-9]+).([0-9]+).([0-9]+)(?:-rc.([0-9]+))?/);
(!matches || matches.length < 4) && console.error(`Invalid version '${version}'. Expected: major.minor.patch[-rc.x]`);
var APIVersion = { major: Number.parseInt(matches[1]), minor: Number.parseInt(matches[2]), patch: Number.parseInt(matches[3]), rc: matches[4] !== void 0 ? Number.parseInt(matches[4]) : 0 };
function clamp(val, min, max) {
  return Math.max(Math.min(max, val), min);
}
function capitalizeFirstUTF8(str) {
  return `${str[0].toUpperCase()}${str.substring(1)}`;
}
var MaterialParamType = ((MaterialParamType2) => (MaterialParamType2[MaterialParamType2.UnsignedInt = 0] = "UnsignedInt", MaterialParamType2[MaterialParamType2.Int = 1] = "Int", MaterialParamType2[MaterialParamType2.HalfFloat = 2] = "HalfFloat", MaterialParamType2[MaterialParamType2.Float = 3] = "Float", MaterialParamType2[MaterialParamType2.Sampler = 4] = "Sampler", MaterialParamType2[MaterialParamType2.Font = 5] = "Font", MaterialParamType2))(MaterialParamType || {});
var Material = class extends Resource {
  static getResourceType() {
    return 1;
  }
  constructor(engine2, params) {
    if (typeof params != "number") {
      if (!params?.pipeline)
        throw new Error("Missing parameter 'pipeline'");
      let template = engine2.materials.getTemplate(params.pipeline), material = new template();
      return super(engine2, material._index), material;
    }
    super(engine2, params);
  }
  hasParameter(name) {
    let parameters = this.constructor.Parameters;
    return parameters && parameters.has(name);
  }
  get shader() {
    return this.pipeline;
  }
  get pipeline() {
    let wasm = this.engine.wasm;
    return wasm.UTF8ToString(wasm._wl_material_get_pipeline(this._id));
  }
  clone() {
    let index = this.engine.wasm._wl_material_clone(this._id);
    return this.engine.materials.wrap(index);
  }
  toString() {
    return this.isDestroyed ? "Material(destroyed)" : `Material('${this.pipeline}', ${this._index})`;
  }
  static wrap(engine2, index) {
    return engine2.materials.wrap(index);
  }
};
var MaterialManager = class extends ResourceManager {
  _materialTemplates = [];
  constructor(engine2) {
    super(engine2, Material), this._cacheDefinitions();
  }
  wrap(index) {
    if (index <= 0)
      return null;
    let cached = this._cache[index];
    if (cached)
      return cached;
    let definition = this.engine.wasm._wl_material_get_definition(index), Template = this._materialTemplates[definition], material = new Template(index);
    return this._wrapInstance(material);
  }
  getTemplate(pipeline) {
    let wasm = this.engine.wasm, index = wasm._wl_get_material_definition_index(wasm.tempUTF8(pipeline));
    if (!index)
      throw new Error(`Pipeline '${pipeline}' doesn't exist in the scene`);
    return this._materialTemplates[index];
  }
  _wrapInstance(instance) {
    if (this._cache[instance.index] = instance, !this.engine.legacyMaterialSupport)
      return instance;
    let proxy = new Proxy(instance, { get(target, prop) {
      if (!target.hasParameter(prop))
        return target[prop];
      let name = `get${capitalizeFirstUTF8(prop)}`;
      return target[name]();
    }, set(target, prop, value) {
      if (!target.hasParameter(prop))
        return target[prop] = value, true;
      let name = `set${capitalizeFirstUTF8(prop)}`;
      return target[name](value), true;
    } });
    return this._cache[instance.index] = proxy, proxy;
  }
  _cacheDefinitions() {
    let count = this.engine.wasm._wl_get_material_definition_count();
    for (let i = 1; i < count; ++i)
      this._materialTemplates[i] = this._createMaterialTemplate(i);
  }
  _createMaterialTemplate(definitionIndex) {
    let engine2 = this.engine, template = class extends Material {
      static Parameters = /* @__PURE__ */ new Set();
      constructor(index) {
        return index = index ?? engine2.wasm._wl_material_create(definitionIndex), super(engine2, index), engine2.materials._wrapInstance(this);
      }
    }, wasm = this.engine.wasm, nbParams = wasm._wl_material_definition_get_param_count(definitionIndex);
    for (let index = 0; index < nbParams; ++index) {
      let name = wasm.UTF8ToString(wasm._wl_material_definition_get_param_name(definitionIndex, index));
      template.Parameters.add(name);
      let t = wasm._wl_material_definition_get_param_type(definitionIndex, index), type = t & 255, componentCount = t >> 8 & 255, capitalized = capitalizeFirstUTF8(name), getterId = `get${capitalized}`, setterId = `set${capitalized}`, templateProto = template.prototype;
      switch (type) {
        case 0:
          templateProto[getterId] = uint32Getter(index, componentCount), templateProto[setterId] = uint32Setter(index);
          break;
        case 1:
          templateProto[getterId] = int32Getter(index, componentCount), templateProto[setterId] = uint32Setter(index);
          break;
        case 2:
        case 3:
          templateProto[getterId] = float32Getter(index, componentCount), templateProto[setterId] = float32Setter(index, componentCount);
          break;
        case 4:
          templateProto[getterId] = samplerGetter(index), templateProto[setterId] = samplerSetter(index);
          break;
        case 5:
          templateProto[getterId] = fontGetter(index);
          break;
      }
    }
    return template;
  }
};
function uint32Getter(index, count) {
  return count === 1 ? function() {
    let wasm = this.engine.wasm;
    return wasm._wl_material_get_param_value(this._id, index, wasm._tempMem), wasm._tempMemUint32[0];
  } : function(out = new Uint32Array(count)) {
    let wasm = this.engine.wasm;
    wasm._wl_material_get_param_value(this._id, index, wasm._tempMem);
    for (let i = 0; i < out.length; ++i)
      out[i] = wasm._tempMemUint32[i];
    return out;
  };
}
function uint32Setter(index) {
  return function(value) {
    this.engine.wasm._wl_material_set_param_value_uint(this._id, index, value);
  };
}
function int32Getter(index, count) {
  return count === 1 ? function() {
    let wasm = this.engine.wasm;
    return wasm._wl_material_get_param_value(this._id, index, wasm._tempMem), wasm._tempMemInt[0];
  } : function(out = new Int32Array(count)) {
    let wasm = this.engine.wasm;
    wasm._wl_material_get_param_value(this._id, index, wasm._tempMem);
    for (let i = 0; i < out.length; ++i)
      out[i] = wasm._tempMemInt[i];
    return out;
  };
}
function float32Getter(index, count) {
  return count === 1 ? function() {
    let wasm = this.engine.wasm;
    return wasm._wl_material_get_param_value(this._id, index, wasm._tempMem), wasm._tempMemFloat[0];
  } : function(out = new Float32Array(count)) {
    let wasm = this.engine.wasm;
    wasm._wl_material_get_param_value(this._id, index, wasm._tempMem);
    for (let i = 0; i < out.length; ++i)
      out[i] = wasm._tempMemFloat[i];
    return out;
  };
}
function float32Setter(index, count) {
  return function(value) {
    let wasm = this.engine.wasm, actualCount = 1;
    if (typeof value == "number")
      wasm._tempMemFloat[0] = value;
    else {
      actualCount = value.length;
      for (let i = 0; i < actualCount; ++i)
        wasm._tempMemFloat[i] = value[i];
    }
    if (actualCount < count)
      throw new Error(`Expected an array ${count} values, got ${actualCount}`);
    wasm._wl_material_set_param_value_float(this._id, index, wasm._tempMem, count);
  };
}
function samplerGetter(index) {
  return function() {
    let wasm = this.engine.wasm;
    return wasm._wl_material_get_param_value(this._id, index, wasm._tempMem), this.engine.textures.wrap(wasm._tempMemInt[0]);
  };
}
function samplerSetter(index) {
  return function(value) {
    this.engine.wasm._wl_material_set_param_value_uint(this._id, index, value?._id ?? 0);
  };
}
function fontGetter(index) {
  return function() {
    let wasm = this.engine.wasm;
    return wasm._wl_material_get_param_value(this._id, index, wasm._tempMem), this.engine.fonts.wrap(wasm._tempMemInt[0]);
  };
}
var MeshManager = class extends ResourceManager {
  constructor(engine2) {
    super(engine2, Mesh);
  }
  create(params) {
    if (!params.vertexCount)
      throw new Error("Missing parameter 'vertexCount'");
    let wasm = this.engine.wasm, indexData = 0, indexType = 0, indexDataSize = 0;
    if (params.indexData)
      switch (indexType = params.indexType || 2, indexDataSize = params.indexData.length * indexType, indexData = wasm._malloc(indexDataSize), indexType) {
        case 1:
          wasm.HEAPU8.set(params.indexData, indexData);
          break;
        case 2:
          wasm.HEAPU16.set(params.indexData, indexData >> 1);
          break;
        case 4:
          wasm.HEAPU32.set(params.indexData, indexData >> 2);
          break;
      }
    let { skinningType = 0 } = params, index = wasm._wl_mesh_create(indexData, indexDataSize, indexType, params.vertexCount, skinningType), instance = new Mesh(this._host, index);
    return this._cache[instance.index] = instance, instance;
  }
};
function needsFlipY(image) {
  return image instanceof ImageBitmap ? 0 : 1;
}
var TextureManager = class _TextureManager extends ResourceManager {
  constructor(engine2) {
    super(engine2, Texture);
  }
  static fetchImage(src, crossOrigin) {
    let url = src instanceof Blob ? URL.createObjectURL(src) : null, promise = new Promise((resolve, reject) => {
      let image = new Image();
      image.crossOrigin = crossOrigin ?? image.crossOrigin, image.addEventListener("load", () => resolve(image), { once: true }), image.addEventListener("error", (e) => reject(e), { once: true }), image.src = isString(src) ? src : url;
    });
    return url && promise.finally(() => URL.revokeObjectURL(url)), promise;
  }
  static fetchImageBitmap(src, options) {
    return src instanceof Blob ? createImageBitmap(src, options) : fetch(src).then((r) => r.blob()).then((b) => createImageBitmap(b, options));
  }
  create(image, params = {}) {
    let wasm = this.engine.wasm;
    if (image instanceof HTMLImageElement && !image.complete)
      throw new Error("image must be ready to create a texture");
    let jsImageIndex = wasm._images.length;
    wasm._images.push(image), wasm._imageSources.push(null);
    let width = image.videoWidth ?? image.width, height = image.videoHeight ?? image.height, border = params.border;
    if (border === void 0) {
      let threshold = wasm._wl_renderer_atlas_downscaleThreshold();
      border = threshold === 0 || Math.max(width, height) < threshold;
    }
    let imageIndex = wasm._wl_image_create(jsImageIndex, border);
    wasm._wl_image_markReady(imageIndex, width, height, needsFlipY(image));
    let index = wasm._wl_texture_create(imageIndex), instance = new Texture(this.engine, index);
    return this._cache[instance.index] = instance, instance;
  }
  load(filename, crossOrigin) {
    return _TextureManager.fetchImage(filename, crossOrigin).then((image) => this.create(image));
  }
};
var XRSessionState = class {
  #webxr;
  sessionMode;
  session;
  frame = null;
  constructor(webxr, mode, session) {
    this.#webxr = webxr, this.sessionMode = mode, this.session = session;
  }
  referenceSpaceForType(type) {
    return this.#webxr.referenceSpaceForType(type);
  }
  set currentReferenceSpace(refSpace) {
    this.#webxr.currentReferenceSpace = refSpace;
  }
  get currentReferenceSpace() {
    return this.#webxr.currentReferenceSpace;
  }
  get currentReferenceSpaceType() {
    return this.#webxr.currentReferenceSpaceType;
  }
  get baseLayer() {
    return this.#webxr.baseLayer;
  }
  get framebuffers() {
    return this.#webxr.framebuffers;
  }
};
var WebXR = class {
  #wasm;
  engine;
  sessionState = null;
  colorFormat = 32856;
  depthFormat = 36012;
  textureType = "texture";
  onSessionEnd = new Emitter();
  onSessionStart = new RetainEmitter();
  onSessionFirstFrame = new Emitter();
  arSupported = false;
  vrSupported = false;
  baseLayer = null;
  framebufferScaleFactor = 1;
  _webglBinding = null;
  _initXR = false;
  _inXR = false;
  _refSpaces = { viewer: void 0, local: void 0, "local-floor": void 0, "bounded-floor": void 0, unbounded: void 0 };
  _refSpace = null;
  _refSpaceType = null;
  _fbo = 0;
  _allowLayers = false;
  _requestAnimationFrameId = null;
  _initialReferenceSpaceType = null;
  _tempPosition = new Float32Array(3);
  _tempRotation = new Float32Array(4);
  _tempPose(transform) {
    let p = transform.position;
    this._tempPosition[0] = p.x, this._tempPosition[1] = p.y, this._tempPosition[2] = p.z;
    let o = transform.orientation;
    this._tempRotation[0] = o.x, this._tempRotation[1] = o.y, this._tempRotation[2] = o.z, this._tempRotation[3] = o.w;
  }
  constructor(engine2) {
    this.engine = engine2, this.#wasm = engine2.wasm;
  }
  checkXRSupport() {
    if (typeof navigator > "u")
      return Promise.resolve(false);
    if (!navigator.xr) {
      let isLocalhost = location.hostname === "localhost" || location.hostname === "127.0.0.1", missingHTTPS = location.protocol !== "https:" && !isLocalhost;
      return console.warn(missingHTTPS ? "WebXR is only supported with HTTPS or on localhost!" : "WebXR unsupported in this browser."), Promise.resolve(false);
    }
    let vrPromise = navigator.xr.isSessionSupported("immersive-vr").then((supported) => this.vrSupported = supported).catch(() => this.vrSupported = false), arPromise = navigator.xr.isSessionSupported("immersive-ar").then((supported) => this.arSupported = supported).catch(() => this.arSupported = false);
    return Promise.all([vrPromise, arPromise]).then(() => this.vrSupported || this.arSupported);
  }
  async init(framebufferScaleFactor, offerSessionOptions) {
    if (!await this.checkXRSupport())
      return;
    this.framebufferScaleFactor = framebufferScaleFactor;
    let onXRStart = () => {
      this._initialReferenceSpaceType = this.currentReferenceSpaceType;
      let newSpace = this._refSpaces.local ?? this._refSpaces.viewer;
      this.currentReferenceSpace = newSpace;
    };
    if (this.onSessionStart.add(onXRStart), this.engine.onLoadingScreenEnd.once(() => {
      this.onSessionStart.remove(onXRStart), this._initialReferenceSpaceType && (this.currentReferenceSpace = this._refSpaces[this._initialReferenceSpaceType] ?? this._refSpaces.viewer, this._initialReferenceSpaceType = null);
    }), offerSessionOptions !== null) {
      let mode = offerSessionOptions.mode;
      mode == "auto" && (this.vrSupported ? mode = "immersive-vr" : this.arSupported ? mode = "immersive-ar" : mode = "inline");
      let offerSession = () => {
        this.offerSession(mode, offerSessionOptions.features, offerSessionOptions.optionalFeatures).then((s) => s.addEventListener("end", offerSession)).catch(console.warn);
      };
      offerSession();
    }
  }
  referenceSpaceForType(type) {
    return this._refSpaces[type] ?? null;
  }
  set currentReferenceSpace(refSpace) {
    this._refSpace = refSpace, this._refSpaceType = null;
    for (let type of Object.keys(this._refSpaces))
      this._refSpaces[type] === refSpace && (this._refSpaceType = type);
  }
  get currentReferenceSpace() {
    return this._refSpace;
  }
  get currentReferenceSpaceType() {
    return this._refSpaceType;
  }
  get framebuffers() {
    return Array.isArray(this._fbo) ? this._fbo.map((id) => this.#wasm.GL.framebuffers[id]) : [this.#wasm.GL.framebuffers[this._fbo]];
  }
  updateViewState(inXR) {
    let scene = this.engine.scene;
    inXR = inXR ?? this._inXR, scene.mainView && (scene.mainView.active = !inXR), scene.leftEyeView && scene.rightEyeView && (scene.leftEyeView.active = inXR, scene.rightEyeView.active = inXR);
  }
  updateProjectionParams(near, far) {
    if (!this.sessionState)
      return;
    let scene = this.engine.scene;
    near ??= scene.leftEyeView.near, far ??= scene.leftEyeView.far;
    let reverseZ = !!this.engine.isReverseZEnabled;
    this.sessionState.session.updateRenderState({ depthNear: reverseZ ? far : near, depthFar: reverseZ ? near : far });
  }
  requestSession(mode, features, optionalFeatures = []) {
    let options = this.sessionOptions(features, optionalFeatures);
    return navigator.xr.requestSession(mode, options).then(async (s) => (await this.engine.canvas.getContext("webgl2").makeXRCompatible(), this.startSession(s, mode), s));
  }
  offerSession(mode, features, optionalFeatures = []) {
    if (!navigator.xr.offerSession)
      return Promise.reject("WebXR offerSession() unsupported in this browser.");
    let options = this.sessionOptions(features, optionalFeatures);
    return navigator.xr.offerSession(mode, options).then(async (s) => (await this.engine.canvas.getContext("webgl2").makeXRCompatible(), this.startSession(s, mode), s));
  }
  async startSession(session, mode) {
    if (session == this.sessionState?.session)
      return;
    this.sessionState = new XRSessionState(this, mode, session), session.addEventListener("end", () => {
      this.endSession();
    });
    let gl = this.engine.canvas.getContext("webgl2"), useLayers = this._allowLayers || session.enabledFeatures?.includes("layers");
    if (useLayers) {
      console.log("Using WebXR Layers API"), this._webglBinding = new XRWebGLBinding(session, gl);
      let layer = this.baseLayer = this._webglBinding.createProjectionLayer({ scaleFactor: this.framebufferScaleFactor, colorFormat: this.colorFormat, depthFormat: 0, textureType: this.textureType ? this.textureType : "texture-array" });
      session.updateRenderState({ layers: [layer] });
    } else {
      let layer = this.baseLayer = new XRWebGLLayer(session, gl, { framebufferScaleFactor: this.framebufferScaleFactor });
      session.updateRenderState({ baseLayer: layer });
    }
    let promises = [];
    for (let type of Object.keys(this._refSpaces))
      promises.push(session.requestReferenceSpace(type).then((refSpace) => (this._refSpaces[type] = refSpace, refSpace)));
    await Promise.allSettled(promises).then((results) => {
      for (let i = results.length - 1; i >= 0; --i) {
        let result = results[i];
        if (result.status !== "rejected") {
          this._refSpaceType = Object.keys(this._refSpaces)[i], this._refSpace = result.value;
          break;
        }
      }
    });
    let isVR = mode == "immersive-vr", scene = this.engine.scene;
    if (isVR && (!scene.leftEyeView || !scene.rightEyeView)) {
      console.error("sessionStart(): VR sessions require 1 classic view, a left and a right view");
      return;
    }
    this.updateViewState(true), this.updateProjectionParams(void 0, void 0), this.onSessionStart.notify(session, this.sessionState.sessionMode), this.#wasm._wl_reset_context(), console.log(`WebXR ${isVR ? "VR" : "AR"} session started`), this.sessionState.session.addEventListener("visibilitychange", (event) => {
      switch (event.session.visibilityState) {
        case "visible":
          this.#wasm._wl_xr_focus();
        case "visible-blurred":
          this.#wasm._wl_xr_blur();
        case "hidden":
          this.#wasm._wl_xr_hide();
      }
    }), this._initXR = true, this._requestAnimationFrameId = session.requestAnimationFrame(useLayers ? this.nextFrameLayers.bind(this) : this.nextFrameSingle.bind(this));
  }
  sessionOptions(requiredFeatures, optionalFeatures = []) {
    this._allowLayers && !optionalFeatures.includes("layers") && optionalFeatures.push("layers");
    let params = { requiredFeatures, optionalFeatures };
    return (requiredFeatures.includes("depth-sensing") || optionalFeatures.includes("depth-sensing")) && (params.depthSensing = { usagePreference: ["gpu-optimized", "cpu-optimized"], dataFormatPreference: ["float32", "luminance-alpha"] }), params;
  }
  endSession() {
    if (this.sessionState.session.cancelAnimationFrame(this._requestAnimationFrameId), this._requestAnimationFrameId = null, this.sessionState = null, this.baseLayer = null, this._webglBinding = null, Array.isArray(this._fbo)) {
      let gl = this.engine.canvas.getContext("webgl2"), GL = this.#wasm.GL;
      for (let id of this._fbo) {
        let framebuffer = GL.framebuffers[id];
        framebuffer && (gl.deleteFramebuffer(framebuffer), framebuffer.name = 0, GL.framebuffers[id] = null);
      }
    }
    this._fbo = 0, this.#wasm._wl_reset_context(), this.onSessionStart instanceof RetainEmitter && this.onSessionStart.reset(), this.onSessionEnd.notify(), console.log("WebXR session ended"), this._inXR = false, this.updateViewState(false);
    let scene = this.engine.scene;
    this.#wasm._wl_xr_exit(), scene.leftEyeView._generateProjectionMatrix(), scene.rightEyeView._generateProjectionMatrix(), this.#wasm._wl_application_redraw();
  }
  nextFrame(time, frame) {
    this.sessionState.frame = frame;
    let session = frame.session, pose = frame.getViewerPose(this._refSpace);
    if (!pose)
      return;
    let scene = this.engine.scene;
    if (this._initXR) {
      scene.rightEyeView.active = pose.views.length > 1;
      let useLayers = !session.renderState.baseLayer, isMultisampled = !useLayers || !!this.engine.canvas.getContext("webgl2").getExtension("WEBGL_multisampled_render_to_texture");
      this.#wasm._wl_xr_init(pose.views.length, useLayers, isMultisampled), this._initXR = false, this._inXR = true, this.onSessionFirstFrame.notify(session, this.sessionState.sessionMode);
    }
    this._tempPose(pose.transform), scene._setInputTransformation(0, this._tempPosition, this._tempRotation);
    for (let i = 0; i < pose.views.length && i < 2; ++i) {
      let view = pose.views[i], viewIndex = view.eye == "right" ? 1 : 0;
      this._tempPose(view.transform), scene._setInputTransformation(1 + viewIndex, this._tempPosition, this._tempRotation);
    }
    for (let inputSource of session.inputSources) {
      let handedness = -1;
      inputSource.handedness == "left" ? handedness = 0 : inputSource.handedness == "right" && (handedness = 1), this._updateInputComponent(frame, inputSource.gripSpace, 3 + handedness), this._updateInputComponent(frame, inputSource.targetRaySpace, 5 + handedness);
    }
    this.#wasm._wl_nextFrame(0);
  }
  nextFrameSingle(time, frame) {
    let session = frame.session;
    this.sessionState != null && (this._requestAnimationFrameId = session.requestAnimationFrame(this.nextFrameSingle.bind(this)));
    let pose = frame.getViewerPose(this._refSpace);
    if (!pose)
      return;
    let gl = this.engine.canvas.getContext("webgl2"), GL = this.#wasm.GL, glLayer = session.renderState.baseLayer;
    if (glLayer.framebuffer) {
      let id = this._fbo || GL.getNewId(GL.framebuffers);
      glLayer.framebuffer.name = id, GL.framebuffers[id] = glLayer.framebuffer, this._fbo = id, gl.bindFramebuffer(gl.FRAMEBUFFER, GL.framebuffers[id]);
    }
    for (let i = 0; i < pose.views.length; ++i) {
      let view = pose.views[i], viewport = glLayer.getViewport(view), destView;
      view.eye == "left" ? destView = this.engine.scene.leftEyeView : view.eye == "right" ? destView = this.engine.scene.rightEyeView : destView = this.engine.scene._components.componentAt(ViewComponent, i), destView._setViewport(viewport.x, viewport.y, viewport.width, viewport.height), destView._setProjectionMatrix(view.projectionMatrix), this.#wasm._wl_view_component_remapProjectionMatrix(destView._id, this.engine.isReverseZEnabled, false), this.#wasm._wl_view_component_set_externalFramebuffer(destView._id, this._fbo);
    }
    this.nextFrame(time, frame);
  }
  nextFrameLayers(time, frame) {
    let session = frame.session;
    this.sessionState != null && (this._requestAnimationFrameId = session.requestAnimationFrame(this.nextFrameLayers.bind(this)));
    let pose = frame.getViewerPose(this._refSpace), layer = this.baseLayer, binding = this._webglBinding, gl = this.engine.canvas.getContext("webgl2"), GL = this.#wasm.GL, createFramebuffer = !this._fbo, textureArray = layer.textureArrayLength > 1;
    createFramebuffer && (this._fbo = new Array(textureArray ? 2 : 1).fill(0).map(() => {
      let id = GL.getNewId(GL.framebuffers), framebuffer = gl.createFramebuffer();
      return GL.framebuffers[id] = framebuffer, framebuffer.name = id, id;
    }), textureArray || this._fbo.push(this._fbo[0]));
    let multisampleToTexture = gl.getExtension("WEBGL_multisampled_render_to_texture"), depthTexture = null, ids = this._fbo;
    pose.views.forEach((view) => {
      let viewIndex = view.eye == "right" ? 1 : 0, subImage = binding.getViewSubImage(layer, view), viewport = subImage.viewport, destView;
      if (view.eye == "right" ? destView = this.engine.scene.rightEyeView : destView = this.engine.scene.leftEyeView, destView._setViewport(viewport.x, viewport.y, viewport.width, viewport.height), destView._setProjectionMatrix(view.projectionMatrix), this.#wasm._wl_view_component_remapProjectionMatrix(destView._id, this.engine.isReverseZEnabled, false), this.#wasm._wl_view_component_set_externalFramebuffer(destView._id, ids[viewIndex]), !createFramebuffer)
        return;
      let needDepth = !!multisampleToTexture;
      if (needDepth && !depthTexture) {
        depthTexture = gl.createTexture();
        let depthImageId = depthTexture.name = GL.getNewId(GL.textures);
        GL.textures[depthImageId] = depthTexture;
        let target = textureArray ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
        gl.bindTexture(target, depthTexture), gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST), gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE), gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE), textureArray ? gl.texStorage3D(target, 1, this.depthFormat, subImage.textureWidth, subImage.textureHeight, layer.textureArrayLength ?? 1) : gl.texStorage2D(target, 1, this.depthFormat, subImage.textureWidth, subImage.textureHeight), gl.bindTexture(target, null);
      }
      if (!textureArray && viewIndex != 0)
        return;
      let colorTexture = subImage.colorTexture, colorImageId = colorTexture.name = colorTexture.name || GL.getNewId(GL.textures);
      GL.textures[colorImageId] = colorTexture, gl.bindFramebuffer(gl.FRAMEBUFFER, GL.framebuffers[ids[viewIndex]]), textureArray ? (gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, subImage.colorTexture, 0, subImage.imageIndex), needDepth && gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, depthTexture, 0, subImage.imageIndex)) : multisampleToTexture ? (multisampleToTexture.framebufferTexture2DMultisampleEXT(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, subImage.colorTexture, 0, 4), needDepth && multisampleToTexture.framebufferTexture2DMultisampleEXT(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTexture, 0, 4)) : (gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, subImage.colorTexture, 0), needDepth && gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTexture, 0)), gl.checkFramebufferStatus(gl.FRAMEBUFFER) || console.error("Target framebuffer for", view.eye, "eye is incomplete."), gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }), this.nextFrame(time, frame);
  }
  _updateInputComponent(frame, space, inputType) {
    if (!space)
      return;
    let pose = frame.getPose(space, this._refSpace);
    !pose || Number.isNaN(pose.transform.matrix[0]) || (this._tempPose(pose.transform), this.engine.scene._setInputTransformation(inputType, this._tempPosition, this._tempRotation));
  }
};
var GLTFExtensions = class {
  objectCount;
  root = {};
  mesh = {};
  node = {};
  constructor(count) {
    this.objectCount = count;
  }
};
var PrefabGLTF = class extends Prefab {
  extensions = null;
  constructor(engine2, index) {
    super(engine2, index), this.extensions = this._readExtensions();
  }
  _processInstantiaton(dest, root, result) {
    if (!this.extensions)
      return null;
    let wasm = this.engine.wasm, count = this.extensions.objectCount, idMapping = new Array(count), activeRootIndex = wasm._wl_object_index(root._id);
    for (let i = 0; i < count; ++i) {
      let mappedId = wasm._wl_glTF_scene_extensions_gltfIndex_to_id(this._index, dest._index, activeRootIndex, i);
      idMapping[i] = mappedId;
    }
    let remapped = { mesh: {}, node: {}, idMapping };
    for (let gltfIndex in this.extensions.mesh) {
      let id = idMapping[gltfIndex];
      remapped.mesh[id] = this.extensions.mesh[gltfIndex];
    }
    for (let gltfIndex in this.extensions.node) {
      let id = idMapping[gltfIndex];
      remapped.node[id] = this.extensions.node[gltfIndex];
    }
    result.extensions = remapped;
  }
  _readExtensions() {
    let wasm = this.engine.wasm, ptr = wasm._wl_glTF_scene_get_extensions(this._index);
    if (!ptr)
      return null;
    let index = ptr / 4, data = wasm.HEAPU32, readString = () => {
      let strPtr = data[index++], strLen = data[index++];
      return wasm.UTF8ViewToString(strPtr, strPtr + strLen);
    }, objectCount = data[index++], extensions = new GLTFExtensions(objectCount), meshExtensionsSize = data[index++];
    for (let i = 0; i < meshExtensionsSize; ++i) {
      let objectId = data[index++];
      extensions.mesh[objectId] = JSON.parse(readString());
    }
    let nodeExtensionsSize = data[index++];
    for (let i = 0; i < nodeExtensionsSize; ++i) {
      let objectId = data[index++];
      extensions.node[objectId] = JSON.parse(readString());
    }
    let rootExtensionsStr = readString();
    return rootExtensionsStr && (extensions.root = JSON.parse(rootExtensionsStr)), extensions;
  }
};
var MAGIC_BIN = "WLEV";
var SceneType = ((SceneType2) => (SceneType2[SceneType2.Prefab = 0] = "Prefab", SceneType2[SceneType2.Main = 1] = "Main", SceneType2[SceneType2.Dependency = 2] = "Dependency", SceneType2))(SceneType || {});
var ChunkedSceneLoadSink = class {
  #wasm;
  #type;
  #offset = 0;
  #requested = 0;
  #firstChunk = true;
  _loadIndex = -1;
  sceneIndex = -1;
  #ptr = 0;
  #bufferSize = 0;
  constructor(engine2, type, url) {
    this.#wasm = engine2.wasm, this.#type = type, this._loadIndex = this.#wasm._wl_scene_create_chunked_start(this.#wasm.tempUTF8(url)), this.#requested = this.#wasm._wl_scene_create_chunked_buffer_size(this._loadIndex), this._resizeBuffer(this.#requested);
  }
  _resizeBuffer(size) {
    this.#bufferSize > 0 && this.#wasm._free(this.#ptr), this.#bufferSize = size, this.#ptr = size ? this.#wasm._malloc(size) : 0;
  }
  _throwError(reason) {
    throw this.abort(), new Error(reason);
  }
  write(blob) {
    let read = 0;
    for (; read < blob.length; ) {
      let toRead = Math.min(blob.length - read, this.#bufferSize - this.#offset);
      if (this.#wasm.HEAPU8.set(blob.subarray(read, read + toRead), this.#ptr + this.#offset), this.#offset += toRead, read += toRead, this.#requested > this.#offset)
        continue;
      let readSizePtr = this.#wasm._tempMem, requestedPtr = this.#wasm._tempMem + 4, success;
      try {
        success = this.#wasm._wl_scene_create_chunked_next(this._loadIndex, this.#ptr, this.#offset, readSizePtr, requestedPtr);
      } catch {
        success = false;
      }
      success || this._throwError("Chunk parsing failed");
      let sentSize = this.#offset, readSize = this.#wasm._tempMemUint32[0];
      this.#requested = this.#wasm._tempMemUint32[1];
      let extraSize = sentSize - readSize;
      extraSize > this.#requested && this._throwError("Unexpected extra data"), readSize && (extraSize > 0 && this.#wasm.HEAPU8.copyWithin(this.#ptr, this.#ptr + readSize, this.#ptr + sentSize), this.#offset = extraSize, this.#firstChunk && (this._resizeBuffer(this.#wasm._wl_scene_create_chunked_buffer_size(this._loadIndex)), this.#firstChunk = false));
    }
  }
  close() {
    switch (this.#requested > 0 && this._throwError("Unexpected end of data"), this._resizeBuffer(0), this.#type) {
      case 0:
        this.sceneIndex = this.#wasm._wl_scene_create_chunked_end_prefab(this._loadIndex);
        break;
      case 1:
        this.#wasm._wl_scene_create_chunked_end_main(this._loadIndex), this.sceneIndex = 0;
        break;
      case 2:
        this.#wasm._wl_scene_create_chunked_end_queued(this._loadIndex);
        break;
      default:
        this.#wasm._wl_scene_create_chunked_abort(this._loadIndex);
        break;
    }
    this._loadIndex = -1;
  }
  abort() {
    this._loadIndex !== -1 && (this.#wasm._wl_scene_create_chunked_abort(this._loadIndex), this._loadIndex = -1, this._resizeBuffer(0));
  }
  get size() {
    return this.#bufferSize;
  }
};
var Scene = class _Scene extends Prefab {
  onPreRender = new Emitter();
  onPostRender = new Emitter();
  _rayHit;
  _hit;
  _environment;
  _ssao = new SSAO(this);
  _jsSystems = [];
  _componentTypeToSystem = [];
  _registrationVersion = Number.NEGATIVE_INFINITY;
  constructor(engine2, index) {
    super(engine2, index), this._rayHit = this.engine?.wasm._malloc(4 * (3 * 4 + 3 * 4 + 4 + 2) + 4), this._hit = new RayHit(this, this._rayHit), this._environment = new Environment(this);
  }
  instantiate(prefab) {
    if (prefab._index === this._index)
      throw new Error("Can't instantiate scene into itself");
    let id = this.engine.wasm._wl_scene_instantiate(prefab._index, this._index), result = { root: this.wrap(id) };
    if (prefab instanceof PrefabGLTF) {
      let obj = this.wrap(id);
      prefab._processInstantiaton(this, obj, result);
    }
    return result;
  }
  destroy() {
    if (this.isActive)
      throw new Error(`Attempt to destroy ${this}, but destroying the active scene is not supported`);
    let wasm = this.engine.wasm, rayPtr = this._rayHit;
    super.destroy(), wasm._free(rayPtr);
  }
  get views() {
    return this._components.components(ViewComponent, false);
  }
  get activeViews() {
    return this._components.components(ViewComponent, true);
  }
  get mainView() {
    let id = this.engine.wasm._wl_scene_get_mainView(this._index);
    return this._components.wrapView(id);
  }
  set mainView(view) {
    view && (this.assertOrigin(view), this.engine.wasm._wl_scene_set_mainView(view._id));
  }
  get leftEyeView() {
    let id = this.engine.wasm._wl_scene_get_leftView(this._index);
    return this._components.wrapView(id);
  }
  get rightEyeView() {
    let id = this.engine.wasm._wl_scene_get_rightView(this._index);
    return this._components.wrapView(id);
  }
  set probeVolumeScenario(scenario) {
    this.engine.wasm._wl_scene_set_probeVolumeScenario(this._index, scenario?._index ?? 0);
  }
  get probeVolumeScenario() {
    let index = this.engine.wasm._wl_scene_get_probeVolumeScenario(this._index);
    return this.engine.probeVolumeScenarios.wrap(index);
  }
  _setInputTransformation(type, position, orientation) {
    let wasm = this.engine.wasm;
    wasm.requireTempMem(4 * 2 * 4), wasm._tempMemFloat.set(position), wasm._tempMemFloat.set(orientation, 4), wasm._wl_input_set_transformation(this._index, type, wasm._tempMem);
  }
  rayCast(o, d, groupMask, maxDistance = 100) {
    return this.engine.wasm._wl_scene_ray_cast(this._index, o[0], o[1], o[2], d[0], d[1], d[2], groupMask, this._rayHit, maxDistance), this._hit;
  }
  set clearColor(color) {
    this.engine.wasm._wl_scene_set_clearColor(color[0], color[1], color[2], color[3]);
  }
  set colorClearEnabled(b) {
    this.engine.wasm._wl_scene_enableColorClear(b);
  }
  async load(options) {
    let engine2 = this.engine, dispatchReadyEvent = false, opts;
    isString(options) ? opts = await _Scene.loadBuffer(options, (bytes, size) => {
      this.engine.log.info(1, `Scene downloading: ${bytes} / ${size}`), this.engine.setLoadingProgress(bytes / size);
    }) : (opts = options, dispatchReadyEvent = options.dispatchReadyEvent ?? false);
    let scene = await engine2.loadMainSceneFromBuffer({ ...opts, dispatchReadyEvent });
    return engine2.onSceneLoaded.notify(), scene;
  }
  async append(file, options = {}) {
    let { baseURL = isString(file) ? getBaseUrl(file) : this.baseURL } = options, buffer = isString(file) ? await fetchWithProgress(file) : file, data = new Uint8Array(buffer), scene = data.byteLength > MAGIC_BIN.length && data.subarray(0, MAGIC_BIN.length).every((value, i) => value === MAGIC_BIN.charCodeAt(i)) ? this.engine.loadPrefabFromBuffer({ buffer, baseURL }) : await this.engine.loadGLTFFromBuffer({ buffer, baseURL, extensions: options.loadGltfExtensions }), result = this.instantiate(scene);
    return scene instanceof PrefabGLTF ? scene.extensions ? { root: result.root, extensions: { ...result.extensions, root: scene.extensions.root } } : result.root : (scene.destroy(), result.root);
  }
  setLoadingProgress(percentage) {
    this.engine.setLoadingProgress(percentage);
  }
  dispatchReadyEvent() {
    document.dispatchEvent(new CustomEvent("wle-scene-ready", { detail: { filename: this.filename } }));
  }
  set skyMaterial(material) {
    this.engine.wasm._wl_scene_set_sky_material(this._index, material?._id ?? 0);
  }
  get skyMaterial() {
    let index = this.engine.wasm._wl_scene_get_sky_material(this._index);
    return this.engine.materials.wrap(index);
  }
  get environment() {
    return this._environment;
  }
  get ssao() {
    return this._ssao;
  }
  get componentsBundle() {
    let wasm = this.engine.wasm, ptr = wasm._wl_scene_get_componentsBundle(this._index);
    return ptr ? wasm.UTF8ToString(ptr) : null;
  }
  reset() {
  }
  _runUpdateJs(dt) {
    this._cacheJsSystems(false);
    for (let s = 0; s < this._jsSystems.length; ++s) {
      let system = this._jsSystems[s];
      for (let i = 0; i < system.length; ++i) {
        let component = system[i];
        component.active && component._triggerUpdate(dt);
      }
    }
  }
  _activate() {
    this._cacheJsSystems(true), this.engine.wasm._wl_scene_activate(this._index);
  }
  _postDeactivate() {
    this._jsSystems.length = 0;
  }
  async _downloadDependencies() {
    let wasm = this.engine.wasm, count = wasm._wl_scene_queued_bin_count(this._index);
    if (!count)
      return Promise.resolve();
    let urls = new Array(count).fill(0).map((_, i) => {
      let ptr = wasm._wl_scene_queued_bin_path(this._index, i);
      return wasm.UTF8ToString(ptr);
    });
    return wasm._wl_scene_clear_queued_bin_list(this._index), Promise.all(urls.map((url) => this.engine._loadResourcesBin(url)));
  }
  _onComponentCreated(component, type) {
    if (!this.isActive)
      return;
    let systemIndex = this._componentTypeToSystem[type];
    if (systemIndex === null)
      return;
    this._jsSystems[systemIndex] || (this._jsSystems[systemIndex] = []);
    let system = this._jsSystems[systemIndex];
    component._indexInSystem = system.length, system.push(component);
  }
  _onComponentDestroyed(instance) {
    if (instance._indexInSystem === null || !this.isActive)
      return;
    let typeIndex = this.engine.wasm._componentTypeIndices[instance.type], systemIndex = this._componentTypeToSystem[typeIndex];
    if (systemIndex === null)
      return;
    let system = this._jsSystems[systemIndex], last = system.pop();
    last !== instance && (last._indexInSystem = instance._indexInSystem, system[last._indexInSystem] = last);
  }
  _cacheJsSystems(force) {
    let wasm = this.engine.wasm;
    if (this._registrationVersion !== this.engine._registrationVersion && (this._registrationVersion = this.engine._registrationVersion, this._sortComponentSystems(), force = true), !force)
      return;
    this._jsSystems.length = wasm._componentTypes.length;
    for (let i = 0; i < wasm._componentTypes.length; ++i)
      this._jsSystems[i] = [];
    let components = this._jsComponents;
    for (let component of components) {
      if (component.isDestroyed)
        continue;
      let typeIndex = wasm._componentTypeIndices[component.type];
      if (typeIndex === void 0)
        continue;
      let index = this._componentTypeToSystem[typeIndex];
      index !== null && (component._indexInSystem = this._jsSystems[index].length, this._jsSystems[index].push(component));
    }
  }
  _sortComponentSystems() {
    let wasm = this.engine.wasm, types = wasm._componentTypes, indices = wasm._componentTypeIndices, maxCount = types.length, dependencies = new Array(maxCount).fill(null).map((_) => []);
    for (let i = 1; i < maxCount; ++i) {
      let componentClass = types[i];
      if (componentClass.UpdateAfter) {
        let list = Array.isArray(componentClass.UpdateAfter) ? componentClass.UpdateAfter : componentClass.UpdateAfter(this.engine);
        for (let AfterClass of list) {
          let index = indices[AfterClass.TypeName];
          dependencies[i].push(index);
        }
      }
      if (componentClass.UpdateBefore) {
        let list = Array.isArray(componentClass.UpdateBefore) ? componentClass.UpdateBefore : componentClass.UpdateBefore(this.engine);
        for (let BeforeClass of list) {
          let index = indices[BeforeClass.TypeName];
          dependencies[index].push(i);
        }
      }
    }
    this._componentTypeToSystem.length = maxCount, this._componentTypeToSystem.fill(null);
    let order = 0, visited = new Array(maxCount).fill(false), rec = (index) => {
      if (visited[index])
        return;
      visited[index] = true;
      let dependency = dependencies[index];
      for (let i = 0; i < dependency.length; ++i)
        rec(dependency[i]);
      this._componentTypeToSystem[index] = order++;
    };
    for (let i = 1; i < maxCount; ++i)
      rec(i);
  }
};
var ProbeVolumeScenarioManager = class extends ResourceManager {
  constructor(engine2) {
    super(engine2, ProbeVolumeScenario);
  }
  async load(filename) {
    return await this.engine._loadResourcesBin(filename), this.find(filename);
  }
  find(filename) {
    let wasm = this.engine.wasm, ptr = wasm.tempUTF8(filename), index = wasm._wl_probeVolumeScenario_find(ptr);
    return this.wrap(index);
  }
};
var ParticleEffectManager = class extends ResourceManager {
  constructor(engine2) {
    super(engine2, ParticleEffect);
  }
  create(params) {
    if (!params.maxCount)
      throw new Error("Missing parameter 'maxCount'");
    if (params.maxCount < 0 || params.maxCount > 65535)
      throw new Error("'maxCount' must be between 0 and 65535");
    let index = this.engine.wasm._wl_particleEffect_create(params.maxCount, params.mesh?._id ?? 0, params.material?._id ?? 0, params.colors ?? false, params.instanceData ?? false), instance = new ParticleEffect(this._host, index);
    return this._cache[instance.index] = instance, instance;
  }
};
var PipelineManager = class extends ResourceManager {
  constructor(engine2) {
    super(engine2, Pipeline);
  }
  findByName(name) {
    let wasm = this.engine.wasm, namePtr = wasm.tempUTF8(name);
    return this.wrap(wasm._wl_pipeline_findByName(namePtr));
  }
};
function checkRuntimeCompatibility(version2) {
  let { major, minor } = version2, majorDiff = major - APIVersion.major, minorDiff = minor - APIVersion.minor;
  if (!majorDiff && !minorDiff)
    return;
  let error = `checkRuntimeCompatibility(): Version compatibility mismatch:
	\u2192 API and runtime compatibility is enforced on a patch level (versions x.y.*)
`;
  throw majorDiff < 0 || !majorDiff && minorDiff < 0 ? new Error(`${error}	\u2192 Please use a Wonderland Engine editor version >= ${APIVersion.major}.${APIVersion.minor}.*`) : new Error(`${error}	\u2192 Please use a new API version >= ${version2.major}.${version2.minor}.*`);
}
function reloadPage(engine2) {
  let session = engine2.xr?.session ?? null;
  if (!session) {
    location.reload();
    return;
  }
  session.end().then(() => location.reload());
}
var DestroyedPrefabInstance = createDestroyedProxy2("prefab/scene");
var WonderlandEngine = class {
  get onXRSessionEnd() {
    return this.#webxr.onSessionEnd;
  }
  get onXRSessionStart() {
    return this.#webxr.onSessionStart;
  }
  onResize = new Emitter();
  get arSupported() {
    return this.#webxr.arSupported;
  }
  get vrSupported() {
    return this.#webxr.vrSupported;
  }
  onLoadingScreenEnd = new RetainEmitter();
  onSceneLoaded = new Emitter();
  onSceneActivated = new Emitter();
  onHotReloadRequest = new Emitter();
  i18n = new I18N(this);
  get xr() {
    return this.#webxr.sessionState;
  }
  erasePrototypeOnDestroy = false;
  legacyMaterialSupport = true;
  autoHotReload = true;
  loadUncompressedImagesAsBitmap = true;
  _scenes = [];
  _scene;
  _registrationVersion = 0;
  _mainSceneVersion = 0;
  _textures;
  _materials;
  _meshes;
  _morphTargets;
  _fonts;
  _audioClips;
  _particleEffects;
  _pipelines;
  _probeVolumeScenarios;
  _uncompressedPromises = [];
  #wasm;
  #physics = null;
  #webxr;
  #resizeObserver = null;
  #bundleCache = /* @__PURE__ */ new Set();
  #jobUpdate = new Emitter();
  constructor(wasm, loadingScreen, withRenderer) {
    this.#wasm = wasm, this.#wasm._setEngine(this), this.#wasm._loadingScreen = loadingScreen;
    let version2 = this.runtimeVersion, versionString = `${version2.major}.${version2.minor}.${version2.patch}`;
    version2.rc > 0 && (versionString += `-rc${version2.rc}`), this.log.info(0, "Wonderland Engine runtime version:", versionString), this.#webxr = new WebXR(this), checkRuntimeCompatibility(this.#wasm.runtimeVersion), this.#wasm._wl_set_error_callback(this.#wasm.addFunction((messagePtr) => {
      throw new Error(this.#wasm.UTF8ToString(messagePtr));
    }, "vi")), this.#wasm._wl_application_create(), this.#physics = null, this.#wasm.withPhysX && (this.#physics = new Physics(this)), this._init(withRenderer), this._scene = this._reload(0), this.#wasm._wl_set_jobUpdate_callback(this.#wasm.addFunction((jobId, status) => {
      this.#jobUpdate.notify(jobId, status);
    }, "vii")), this.canvas.addEventListener("webglcontextlost", (e) => this.log.error(0, "Context lost:", e), false);
  }
  start() {
    this.wasm._wl_application_start();
  }
  destroy() {
    this.wasm._wl_application_exit(), requestAnimationFrame(() => {
      this.wasm._wl_application_destroy();
    });
  }
  registerComponent(...classes) {
    for (let arg of classes)
      this.wasm._registerComponent(arg);
    ++this._registrationVersion;
  }
  async registerBundle(url, nocache = false) {
    if (!nocache && this.#bundleCache.has(url))
      return;
    this.#bundleCache.add(url), nocache && (url += `?t=${Date.now()}`);
    let register = (await import(url)).default;
    if (typeof register != "function")
      throw new Error(`The bundle '${url}' doesn't have a default exported registration function`);
    register(this);
  }
  setLoadingProgress(percentage) {
    this.wasm._wl_set_loading_screen_progress(clamp(percentage, 0, 1));
  }
  async switchTo(scene, opts = {}) {
    this.wasm._wl_deactivate_activeScene();
    let previous = this.scene;
    previous._postDeactivate(), this._preactivate(scene), scene._activate(), this.#webxr.updateViewState(void 0), this.#webxr.updateProjectionParams(void 0, void 0), this.onLoadingScreenEnd.isDataRetained || this.onLoadingScreenEnd.notify();
    let promises = [], promise = scene._downloadDependencies();
    promises.push(promise);
    let scenario = scene.probeVolumeScenario;
    if (scenario) {
      let scenarioPromise = scenario.loaded ? Promise.resolve(scenario) : this.probeVolumeScenarios.load("scenario.data.bin");
      scenarioPromise = scenarioPromise.then((s) => this.scene.probeVolumeScenario = s), promises.push(scenarioPromise);
    }
    await this.i18n.setLanguage(this.i18n.languageCode(0));
    let { dispatchReadyEvent = false, waitForDependencies = false } = opts;
    waitForDependencies && await Promise.all(promises), this.onSceneActivated.notify(previous, scene), dispatchReadyEvent && scene.dispatchReadyEvent();
  }
  async loadMainScene(options, progress) {
    progress ??= (bytes, size) => {
      this.log.info(1, `Scene downloading: ${bytes} / ${size}`), this.setLoadingProgress(bytes / size);
    };
    let opts = Prefab.makeUrlLoadOptions(options), { streamed = true, nocache = false } = opts;
    if (streamed) {
      let options2 = await Scene.loadStream(opts, progress), { stream, url } = Prefab.validateStreamOptions(options2);
      return this._loadMainScene(stream, url, nocache, options2);
    } else {
      let options2 = await Scene.loadBuffer(opts, progress);
      return this.loadMainSceneFromBuffer(options2);
    }
  }
  async loadMainSceneFromBuffer(options) {
    let { nocache = false } = options, { buffer, url } = Prefab.validateBufferOptions(options);
    return this._loadMainScene(buffer, url, nocache, options);
  }
  async loadPrefab(options, progress) {
    let opts = Prefab.makeUrlLoadOptions(options), { streamed = true } = opts;
    if (streamed) {
      let options2 = await Scene.loadStream(opts, progress), scene = await this._loadSceneFromStream(Prefab, options2);
      return this._validateLoadedPrefab(scene), scene._initialize(), scene;
    } else {
      let options2 = await Scene.loadBuffer(opts, progress);
      return this.loadPrefabFromBuffer(options2);
    }
  }
  loadPrefabFromBuffer(options) {
    let scene = this._loadSceneFromBuffer(Prefab, options);
    return this._validateLoadedPrefab(scene), scene._initialize(), scene;
  }
  async loadScene(options, progress) {
    let opts = Prefab.makeUrlLoadOptions(options), { streamed = true } = opts;
    if (streamed) {
      let options2 = await Scene.loadStream(opts, progress), scene = await this._loadSceneFromStream(Scene, options2);
      return this._validateLoadedScene(scene), scene._initialize(), scene;
    } else {
      let options2 = await Scene.loadBuffer(opts, progress);
      return this.loadSceneFromBuffer(options2);
    }
  }
  async loadGLTF(opts, progress) {
    let memOptions = await Scene.loadBuffer(opts, progress), options = isString(opts) ? memOptions : { ...opts, ...memOptions };
    return this.loadGLTFFromBuffer(options);
  }
  loadSceneFromBuffer(options) {
    let scene = this._loadSceneFromBuffer(Scene, options);
    return this._validateLoadedScene(scene), scene._initialize(), scene;
  }
  loadGLTFFromBuffer(options) {
    Scene.validateBufferOptions(options);
    let { buffer, extensions = false, generateSimpleTangents = false, async = false } = options, wasm = this.wasm;
    if (!wasm._wl_glTF_scene_create)
      throw new Error("Loading .gltf files requires `enableRuntimeGltf` to be checked in the editor Project Settings.");
    let ptr = wasm.copyBufferToHeap(buffer), index = null;
    try {
      index = wasm._wl_glTF_scene_create(extensions, generateSimpleTangents, async, ptr, buffer.byteLength);
    } catch (e) {
      throw wasm._free(ptr), e;
    }
    if (!index)
      throw wasm._free(ptr), new Error("Internal gltf loading error");
    if (async) {
      let jobId = SceneResource._unpackId(index), sceneIndex = SceneResource._unpackSceneIndex(index);
      return this._awaitJob(jobId).then(() => this._createPrefabGLTF(sceneIndex)).finally(() => {
        wasm._free(ptr);
      });
    }
    return wasm._free(ptr), this._createPrefabGLTF(index);
  }
  isRegistered(typeOrClass) {
    return this.#wasm.isRegistered(isString(typeOrClass) ? typeOrClass : typeOrClass.TypeName);
  }
  getComponentClass(typename) {
    let index = this.wasm._componentTypeIndices[typename];
    return index === void 0 ? null : this.wasm._componentTypes[index];
  }
  resize(width, height, devicePixelRatio = window.devicePixelRatio) {
    width = width * devicePixelRatio, height = height * devicePixelRatio, this.canvas.width = width, this.canvas.height = height, this.wasm._wl_application_resize(width, height), this.onResize.notify();
  }
  nextFrame(fixedDelta = 0) {
    this.#wasm._wl_nextFrame(fixedDelta);
  }
  requestXRSession(mode, features, optionalFeatures = []) {
    return this.#webxr.requestSession(mode, features, optionalFeatures);
  }
  offerXRSession(mode, features, optionalFeatures = []) {
    return this.#webxr.offerSession(mode, features, optionalFeatures);
  }
  wrapObject(objectId) {
    return this.scene.wrap(objectId);
  }
  toString() {
    return "engine";
  }
  get scene() {
    return this._scene;
  }
  get wasm() {
    return this.#wasm;
  }
  get webxr() {
    return this.#webxr;
  }
  get canvas() {
    return this.#wasm.canvas;
  }
  get xrSession() {
    return this.xr?.session ?? null;
  }
  get xrFrame() {
    return this.xr?.frame ?? null;
  }
  get xrBaseLayer() {
    return this.xr?.baseLayer ?? null;
  }
  get xrFramebuffer() {
    return this.xr?.framebuffers[0] ?? null;
  }
  get xrFramebufferScaleFactor() {
    return this.#webxr.framebufferScaleFactor;
  }
  set xrFramebufferScaleFactor(value) {
    this.#webxr.framebufferScaleFactor = value;
  }
  get physics() {
    return this.#physics;
  }
  get textures() {
    return this._textures;
  }
  get materials() {
    return this._materials;
  }
  get meshes() {
    return this._meshes;
  }
  get morphTargets() {
    return this._morphTargets;
  }
  get fonts() {
    return this._fonts;
  }
  get particleEffects() {
    return this._particleEffects;
  }
  get pipelines() {
    return this._pipelines;
  }
  get probeVolumeScenarios() {
    return this._probeVolumeScenarios;
  }
  get audioClips() {
    return this._audioClips;
  }
  get images() {
    let wasm = this.wasm, max = wasm._tempMemSize >> 1, count = wasm._wl_get_images(wasm._tempMem, max), result = new Array(count);
    for (let i = 0; i < count; ++i) {
      let index = wasm._tempMemUint16[i];
      result[i] = wasm._images[index];
    }
    return result;
  }
  get imagesPromise() {
    let wasm = this.wasm, max = wasm._tempMemSize >> 1, count = wasm._wl_get_images(wasm._tempMem, max), result = new Array(count);
    for (let i = 0; i < count; ++i) {
      let index = wasm._tempMemUint16[i], loading = this._uncompressedPromises[index];
      result[i] = (loading ?? Promise.resolve()).then(() => wasm._images[index]);
    }
    return Promise.all(result);
  }
  get isTextureStreamingIdle() {
    return !!this.wasm._wl_renderer_streaming_idle();
  }
  get isReverseZEnabled() {
    return !!this.wasm._wl_renderer_isReverseZEnabled();
  }
  set autoResizeCanvas(flag) {
    if (!!this.#resizeObserver !== flag) {
      if (!flag) {
        this.#resizeObserver?.unobserve(this.canvas), this.#resizeObserver = null;
        return;
      }
      this.#resizeObserver = new ResizeObserver((entries) => {
        for (let entry of entries)
          entry.target === this.canvas && this.resize(entry.contentRect.width, entry.contentRect.height);
      }), this.#resizeObserver.observe(this.canvas);
    }
  }
  get autoResizeCanvas() {
    return this.#resizeObserver !== null;
  }
  get runtimeVersion() {
    return this.#wasm.runtimeVersion;
  }
  get log() {
    return this.#wasm._log;
  }
  get graphicsApi() {
    return this.#wasm.preinitializedWebGPUDevice !== null ? 1 : 0;
  }
  _init(withRenderer) {
    if (!this.#wasm._wl_application_init(withRenderer))
      throw new Error("Failed to initializing Wonderland runtime");
    return this.resize(this.canvas.clientWidth, this.canvas.clientHeight), true;
  }
  _reset() {
    return this.wasm.reset(), this._scenes.length = 0, this._scene = this._reload(0), this.#bundleCache.clear(), this._registrationVersion = 0, ++this._mainSceneVersion, this.switchTo(this._scene);
  }
  async _reloadRequest(filename) {
    if (filename === null) {
      reloadPage(this);
      return;
    }
    try {
      this.autoHotReload && await this.loadMainScene({ url: filename, nocache: true });
    } catch (e) {
      console.error("Hot reload request failed to load main scene, reason:", e), setTimeout(() => reloadPage(this), 1e3);
      return;
    }
    this.onHotReloadRequest.notify(filename);
  }
  _createEmpty() {
    let index = this.wasm._wl_scene_create_empty(), scene = new Scene(this, index);
    return this._scenes[index] = scene, scene;
  }
  _destroyScene(instance) {
    this.wasm._wl_scene_destroy(instance._index);
    let index = instance._index;
    instance._index = -1, this.erasePrototypeOnDestroy && Object.setPrototypeOf(instance, DestroyedPrefabInstance), this._scenes[index] = null;
  }
  async _loadResourcesBin(url) {
    let sink = new ChunkedSceneLoadSink(this, 2, url);
    return (await fetchStreamWithProgress(url)).pipeTo(new WritableStream(sink));
  }
  _reload(index) {
    let scene = new Scene(this, index);
    return this._scenes[index] = scene, this._textures = new TextureManager(this), this._materials = new MaterialManager(this), this._meshes = new MeshManager(this), this._morphTargets = new ResourceManager(this, MorphTargets), this._fonts = new ResourceManager(this, Font), this._audioClips = new ResourceManager(this, AudioClip), this._particleEffects = new ParticleEffectManager(this), this._pipelines = new PipelineManager(this), this._probeVolumeScenarios = new ProbeVolumeScenarioManager(this), this._uncompressedPromises.length = 0, scene;
  }
  async _loadMainScene(data, url, nocache, options) {
    nocache && (url += `?t=${Date.now()}`);
    let wasm = this.#wasm, isLoadingScreen = this._mainSceneVersion === 0;
    if (++this._mainSceneVersion, !isLoadingScreen) {
      wasm._wl_deactivate_activeScene();
      for (let i = this._scenes.length - 1; i >= 0; --i) {
        let scene = this._scenes[i];
        scene && scene.destroy();
      }
    }
    this._textures._clear(), this._materials._clear(), this._meshes._clear(), this._morphTargets._clear(), this._uncompressedPromises.length = 0, this._registrationVersion = 0;
    let stream = data instanceof ReadableStream ? data : new ReadableStream(new ArrayBufferSource(data)), sink = new ChunkedSceneLoadSink(this, 1, url);
    await stream.pipeTo(new WritableStream(sink));
    let mainScene = this._reload(sink.sceneIndex);
    this._loadUncompressedImages(mainScene._index), this._preactivate(mainScene);
    let componentsBundle = mainScene.componentsBundle;
    if (componentsBundle) {
      let bundleURL = new URL(componentsBundle, document.baseURI), url2 = nocache ? bundleURL.href.split("?")[0] : bundleURL.href;
      await this.registerBundle(url2, nocache);
    }
    return mainScene._initialize(), await this.switchTo(mainScene, options), mainScene;
  }
  _loadSceneFromBuffer(PrefabClass, options) {
    let { buffer, url } = Scene.validateBufferOptions(options), sink = new ChunkedSceneLoadSink(this, 0, url);
    sink.write(new Uint8Array(buffer)), sink.close();
    let index = sink.sceneIndex, scene = new PrefabClass(this, index);
    return this._scenes[index] = scene, this._loadUncompressedImages(scene._index), scene;
  }
  async _loadSceneFromStream(PrefabClass, options) {
    let { stream, url } = Scene.validateStreamOptions(options), sink = new ChunkedSceneLoadSink(this, 0, url);
    await stream.pipeTo(new WritableStream(sink));
    let index = sink.sceneIndex, scene = new PrefabClass(this, index);
    return this._scenes[index] = scene, this._loadUncompressedImages(scene._index), scene;
  }
  _validateLoadedPrefab(scene) {
    if (this.wasm._wl_scene_activatable(scene._index))
      throw this.wasm._wl_scene_destroy(scene._index), new Error("File is not a prefab. To load a scene, use loadScene() instead");
  }
  _validateLoadedScene(scene) {
    if (!this.wasm._wl_scene_activatable(scene._index))
      throw this.wasm._wl_scene_destroy(scene._index), new Error("File is not a scene. To load a prefab, use loadPrefab() instead");
  }
  _preactivate(scene) {
    this._scene = scene, this.physics && (this.physics._hit._scene = scene);
  }
  _createPrefabGLTF(index) {
    let scene = new PrefabGLTF(this, index);
    return this._scenes[scene._index] = scene, this._loadUncompressedImages(scene._index), scene;
  }
  _loadUncompressedImages(sceneIndex) {
    let mainSceneVersion = this._mainSceneVersion, wasm = this.wasm, bitmapOptions = { colorSpaceConversion: "none", imageOrientation: "flipY" }, imageCount = wasm._wl_resource_count(3);
    for (let i = 1; i < imageCount; ++i) {
      if (wasm._wl_resource_originScene(3, i) !== sceneIndex)
        continue;
      let jsImageIndex = wasm._wl_image_get_jsImage_index(i);
      if (!jsImageIndex)
        continue;
      let src = wasm._imageSources[jsImageIndex];
      if (!src)
        continue;
      let promise = this.loadUncompressedImagesAsBitmap ? TextureManager.fetchImageBitmap(src, bitmapOptions) : TextureManager.fetchImage(src);
      promise.finally(() => {
        this._mainSceneVersion === mainSceneVersion && (wasm._imageSources[jsImageIndex] = null);
      }), this._uncompressedPromises[jsImageIndex] = promise.then((img) => {
        this._mainSceneVersion === mainSceneVersion && (wasm._images[jsImageIndex] = img, wasm._wl_image_markReady(i, img.width, img.height, needsFlipY(img)));
      }).catch((e) => {
        this._mainSceneVersion === mainSceneVersion && this.log.error(1, "Failed to load uncompressed image", e);
      });
    }
  }
  _awaitJob(targetJobId) {
    return new Promise((resolve, reject) => {
      let onJobUpdate = (id, status) => {
        id === targetJobId && (this.#jobUpdate.remove(onJobUpdate), status === 1 ? resolve() : reject());
      };
      this.#jobUpdate.add(onJobUpdate);
    });
  }
};
function assert(bit) {
  if (bit >= 32)
    throw new Error(`BitSet.enable(): Value ${bit} is over 31`);
}
var BitSet = class {
  _bits = 0;
  enable(...bits) {
    for (let bit of bits)
      assert(bit), this._bits |= 1 << bit >>> 0;
    return this;
  }
  enableAll() {
    return this._bits = -1, this;
  }
  disable(...bits) {
    for (let bit of bits)
      assert(bit), this._bits &= ~(1 << bit >>> 0);
    return this;
  }
  disableAll() {
    return this._bits = 0, this;
  }
  enabled(bit) {
    return !!(this._bits & 1 << bit >>> 0);
  }
};
var LogLevel = ((LogLevel2) => (LogLevel2[LogLevel2.Info = 0] = "Info", LogLevel2[LogLevel2.Warn = 1] = "Warn", LogLevel2[LogLevel2.Error = 2] = "Error", LogLevel2))(LogLevel || {});
var Logger = class {
  levels = new BitSet();
  tags = new BitSet().enableAll();
  onLog = new Emitter();
  constructor(...levels) {
    this.levels.enable(...levels);
  }
  info(tag, ...msg) {
    return this.levels.enabled(0) && this.tags.enabled(tag) && console.log(...msg), this.onLog.notify(0, msg, tag), this;
  }
  warn(tag, ...msg) {
    return this.levels.enabled(1) && this.tags.enabled(tag) && console.warn(...msg), this.onLog.notify(1, msg, tag), this;
  }
  error(tag, ...msg) {
    return this.levels.enabled(2) && this.tags.enabled(tag) && console.error(...msg), this.onLog.notify(2, msg, tag), this;
  }
};
var WASM = class {
  wasm = null;
  canvas = null;
  preinitializedWebGPUDevice = null;
  UTF8ViewToString;
  _log = new Logger();
  _deactivate_component_on_error = false;
  _tempMem = null;
  _tempMemSize = 0;
  _tempMemFloat = null;
  _tempMemInt = null;
  _tempMemUint8 = null;
  _tempMemUint32 = null;
  _tempMemUint16 = null;
  _loadingScreen = null;
  _sceneLoadedCallback = [];
  _images = [null];
  _imageSources = [null];
  _components = null;
  _componentTypes = [];
  _componentTypeIndices = {};
  _engine = null;
  _withPhysX = false;
  _utf8Decoder = new TextDecoder("utf8");
  _brokenComponentIndex = 0;
  constructor(threads2) {
    threads2 ? this.UTF8ViewToString = (s, e) => s ? this._utf8Decoder.decode(this.HEAPU8.slice(s, e)) : "" : this.UTF8ViewToString = (s, e) => s ? this._utf8Decoder.decode(this.HEAPU8.subarray(s, e)) : "", this._brokenComponentIndex = this._registerComponent(BrokenComponent);
  }
  get runtimeVersion() {
    let tempBuf = this._malloc(8), tempVersion = new Uint16Array(this.HEAP8.buffer, tempBuf, 4);
    this._wl_runtime_version(tempBuf);
    let version2 = { major: tempVersion[0], minor: tempVersion[1], patch: tempVersion[2], rc: tempVersion[3] };
    return this._free(tempBuf), version2;
  }
  reset() {
    this._wl_reset(), this._components = null, this._images.length = 1, this._imageSources.length = 1, this.allocateTempMemory(1024), this._componentTypes = [], this._componentTypeIndices = {}, this._brokenComponentIndex = this._registerComponent(BrokenComponent);
  }
  isRegistered(type) {
    return type in this._componentTypeIndices;
  }
  _registerComponentLegacy(typeName, params, object) {
    let ctor = class extends Component3 {
    };
    return ctor.TypeName = typeName, ctor.Properties = params, Object.assign(ctor.prototype, object), this._registerComponent(ctor);
  }
  _registerComponent(ctor) {
    if (!ctor.TypeName)
      throw new Error("no name provided for component.");
    if (!ctor.prototype._triggerInit)
      throw new Error(`registerComponent(): Component ${ctor.TypeName} must extend Component`);
    setupComponentClass(ctor);
    let typeIndex = ctor.TypeName in this._componentTypeIndices ? this._componentTypeIndices[ctor.TypeName] : this._componentTypes.length;
    return this._componentTypes[typeIndex] = ctor, this._componentTypeIndices[ctor.TypeName] = typeIndex, ctor === BrokenComponent || (this._log.info(0, "Registered component", ctor.TypeName, `(class ${ctor.name})`, "with index", typeIndex), ctor.onRegister && ctor.onRegister(this._engine)), typeIndex;
  }
  allocateTempMemory(size) {
    this._log.info(0, "Allocating temp mem:", size), this._tempMemSize = size, this._tempMem && this._free(this._tempMem), this._tempMem = this._malloc(this._tempMemSize), this.updateTempMemory();
  }
  requireTempMem(size) {
    this._tempMemSize >= size || this.allocateTempMemory(Math.ceil(size / 1024) * 1024);
  }
  updateTempMemory() {
    this._tempMemFloat = new Float32Array(this.HEAP8.buffer, this._tempMem, this._tempMemSize >> 2), this._tempMemInt = new Int32Array(this.HEAP8.buffer, this._tempMem, this._tempMemSize >> 2), this._tempMemUint32 = new Uint32Array(this.HEAP8.buffer, this._tempMem, this._tempMemSize >> 2), this._tempMemUint16 = new Uint16Array(this.HEAP8.buffer, this._tempMem, this._tempMemSize >> 1), this._tempMemUint8 = new Uint8Array(this.HEAP8.buffer, this._tempMem, this._tempMemSize);
  }
  getTempBufferU8(count) {
    return this.requireTempMem(count), this._tempMemUint8;
  }
  getTempBufferU16(count) {
    return this.requireTempMem(count * 2), this._tempMemUint16;
  }
  getTempBufferU32(count) {
    return this.requireTempMem(count * 4), this._tempMemUint32;
  }
  getTempBufferI32(count) {
    return this.requireTempMem(count * 4), this._tempMemInt;
  }
  getTempBufferF32(count) {
    return this.requireTempMem(count * 4), this._tempMemFloat;
  }
  tempUTF8(str, byteOffset = 0) {
    let strLen = this.lengthBytesUTF8(str) + 1;
    this.requireTempMem(strLen + byteOffset);
    let ptr = this._tempMem + byteOffset;
    return this.stringToUTF8(str, ptr, strLen), ptr;
  }
  copyBufferToHeap(buffer) {
    let size = buffer.byteLength, ptr = this._malloc(size);
    return this.HEAPU8.set(new Uint8Array(buffer), ptr), ptr;
  }
  get withPhysX() {
    return this._withPhysX;
  }
  _setEngine(engine2) {
    this._engine = engine2;
  }
  _wljs_reload(filenamePtr) {
    let filename = filenamePtr ? this.UTF8ToString(filenamePtr) : null;
    this._engine._reloadRequest(filename);
  }
  _wljs_init(withPhysX) {
    this._withPhysX = withPhysX, this.allocateTempMemory(1024);
  }
  _wljs_scene_switch(index) {
    let scene = this._engine._scenes[index];
    this._components = scene?._jsComponents ?? null;
  }
  _wljs_destroy_image(index) {
    let img = this._images[index];
    img && (this._images[index] = null, img.src !== void 0 && (img.src = ""), img.onload !== void 0 && (img.onload = null), img.onerror !== void 0 && (img.onerror = null));
  }
  _wljs_objects_markDestroyed(sceneIndex, idsPtr, count) {
    let scene = this._engine._scenes[sceneIndex], start = idsPtr >>> 1;
    for (let i = 0; i < count; ++i) {
      let id = this.HEAPU16[start + i];
      scene._destroyObject(id);
    }
  }
  _wljs_scene_initialize(sceneIndex, idsPtr, idsEnd, paramDataPtr, paramDataEndPtr, offsetsPtr, offsetsEndPtr) {
    let cborEncoded = this.HEAPU8.subarray(paramDataPtr, paramDataEndPtr), offsets = this.HEAPU32.subarray(offsetsPtr >>> 2, offsetsEndPtr >>> 2), ids = this.HEAPU16.subarray(idsPtr >>> 1, idsEnd >>> 1), scene = this._engine._scenes[sceneIndex], components = scene._jsComponents, cbor = new CBORReader(cborEncoded), componentsCount = 0;
    {
      let typeInfo = cbor.readTypeInfo();
      if (getType(typeInfo) !== 0) {
        this._log.error(0, "Parameters data must be an array");
        return;
      }
      componentsCount = cbor.readArrayLength(typeInfo);
    }
    if (componentsCount !== ids.length) {
      this._log.error(0, `Parameters set for ${componentsCount} components, but expected ${ids.length}`);
      return;
    }
    let decoder = new ComponentPropertyDecoder(scene, offsets);
    for (let i = 0; i < componentsCount; ++i) {
      let id = Component3._pack(sceneIndex, ids[i]), index = this._wl_get_js_component_index_for_id(id), component = components[index];
      decoder.decode(cbor, component);
    }
  }
  _wljs_set_component_param_translation(scene, component, param, valuePtr, valueEndPtr) {
    let comp = this._engine._scenes[scene]._jsComponents[component], value = this.UTF8ViewToString(valuePtr, valueEndPtr), paramName = comp.constructor._propertyOrder[param];
    comp[paramName] = value;
  }
  _wljs_get_component_type_index(namePtr, nameEndPtr) {
    let typename = this.UTF8ViewToString(namePtr, nameEndPtr), index = this._componentTypeIndices[typename];
    return index === void 0 ? this._brokenComponentIndex : index;
  }
  _wljs_component_create(sceneIndex, index, id, type, object) {
    this._engine._scenes[sceneIndex]._createComponentJs(index, id, type, object);
  }
  _wljs_component_init(scene, component) {
    this._engine._scenes[scene]._jsComponents[component]._triggerInit();
  }
  _wljs_component_onActivate(component) {
    this._components[component]._triggerOnActivate();
  }
  _wljs_component_onDeactivate(component) {
    this._components[component]._triggerOnDeactivate();
  }
  _wljs_component_markDestroyed(sceneIndex, manager, componentId) {
    this._engine._scenes[sceneIndex]._destroyComponent(manager, componentId);
  }
  _wljs_swap(scene, a, b) {
    let components = this._engine._scenes[scene]._jsComponents, componentA = components[a];
    components[a] = components[b], components[b] = componentA;
  }
  _wljs_copy(srcSceneIndex, srcIndex, dstSceneIndex, dstIndex, offsetsPtr, copyInfoPtr) {
    let srcScene = this._engine._scenes[srcSceneIndex], destComp = this._engine._scenes[dstSceneIndex]._jsComponents[dstIndex], srcComp = srcScene._jsComponents[srcIndex];
    destComp._copy(srcComp, offsetsPtr, copyInfoPtr);
  }
  _wljs_scene_postUpdate(dt) {
    this._engine.scene._runUpdateJs(dt);
  }
  _wljs_trigger_animationEvent(componentId, namePtr, nameEndPtr) {
    let comp = this._engine.scene._components.wrapAnimation(componentId), nameStr = this.UTF8ViewToString(namePtr, nameEndPtr);
    comp.onEvent.notify(nameStr);
  }
  _wljs_renderer_onPreRenderDraw(pipelineId) {
    let pipeline = this._engine.pipelines.wrap(pipelineId);
    pipeline && pipeline.onPreRender.notify();
  }
  _wljs_renderer_onPostRenderDraw(pipelineId) {
    let pipeline = this._engine.pipelines.wrap(pipelineId);
    pipeline && pipeline.onPostRender.notify();
  }
};
function throwInvalidRuntime(version2) {
  return function() {
    throw new Error(`Feature added in version ${version2}.
	\u2192 Please use a Wonderland Engine editor version >= ${version2}`);
  };
}
var requireRuntime1_5_1 = throwInvalidRuntime("1.5.1");
WASM.prototype._wl_pipeline_get_name = requireRuntime1_5_1;
WASM.prototype._wl_pipeline_get_api_object = requireRuntime1_5_1;
WASM.prototype._wl_pipeline_findByName = requireRuntime1_5_1;
var LOADING_SCREEN_PATH = "WonderlandRuntime-LoadingScreen.bin";
function loadScript(scriptURL) {
  return new Promise((resolve, reject) => {
    let s = document.createElement("script"), node = document.body.appendChild(s);
    s.onload = () => {
      document.body.removeChild(node), resolve();
    }, s.onerror = (e) => {
      document.body.removeChild(node), reject(e);
    }, s.src = scriptURL;
  });
}
async function detectFeatures() {
  let threadsSupported = await threads();
  return threadsSupported ? self.crossOriginIsolated ? console.log("WASM Threads is supported") : console.warn("WASM Threads is supported, but the page is not crossOriginIsolated, therefore thread support is disabled.") : console.warn("WASM Threads is not supported"), threadsSupported = threadsSupported && self.crossOriginIsolated, { threadsSupported };
}
var RequiredWebGPUFeatures = ["texture-compression-bc", "depth32float-stencil8"];
var OptionalWebGPUFeatures = ["timestamp-query"];
async function isWebGPUSupported() {
  let gpu = navigator.gpu;
  if (!gpu)
    return false;
  try {
    let adapter = await gpu.requestAdapter();
    if (!adapter)
      return false;
    for (let feature of RequiredWebGPUFeatures)
      if (!adapter.features.has(feature))
        return false;
    return true;
  } catch {
    return false;
  }
}
async function loadRuntime(runtime, options = {}) {
  let baseURL = getBaseUrl(runtime), { threadsSupported } = await detectFeatures(), { threads: threads2 = true, webgl2 = true, webgpu = false, physx = false, loader = false, renderer = true, xrFramebufferScaleFactor = 1, xrOfferSession = null, loadingScreen = baseURL ? `${baseURL}/${LOADING_SCREEN_PATH}` : LOADING_SCREEN_PATH, loadUncompressedImagesAsBitmap = true, canvas = "canvas", logs = [0, 1, 2] } = options, webgpuEnabled = webgpu && await isWebGPUSupported();
  if (webgpu && !webgpuEnabled && console.warn("WebGPU is not supported"), !webgpuEnabled && !webgl2)
    throw new Error("No suitable rendering backend found. Enabling fallback to WebGL2 is recommended.");
  let useThreads = threads2 && threadsSupported, variant = [];
  loader && variant.push("loader"), physx && variant.push("physx"), webgpuEnabled && variant.push("webgpu"), useThreads && variant.push("threads");
  let variantStr = variant.join("-"), filename = runtime;
  variantStr && (filename = `${filename}-${variantStr}`);
  let download = function(filename2, errorMessage) {
    return fetch(filename2).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(errorMessage)).catch((_) => Promise.reject(errorMessage));
  }, [wasmData, loadingScreenData] = await Promise.all([download(`${filename}.wasm`, `Failed to fetch runtime .wasm file: ${filename}`), download(loadingScreen, "Failed to fetch loading screen file")]), canvasElement = document.getElementById(canvas);
  if (!canvasElement)
    throw new Error(`loadRuntime(): Failed to find canvas with id '${canvas}'`);
  if (!(canvasElement instanceof HTMLCanvasElement))
    throw new Error(`loadRuntime(): HTML element '${canvas}' must be a canvas`);
  let wasm = new WASM(useThreads);
  wasm.wasm = wasmData, wasm.canvas = canvasElement, wasm._log.levels.enable(...logs), window._WL || (window._WL = { runtimes: {} });
  let runtimes = window._WL.runtimes, runtimeGlobalId = variantStr || "default";
  if (runtimes[runtimeGlobalId] || (await loadScript(`${filename}.js`), runtimes[runtimeGlobalId] = window.instantiateWonderlandRuntime, window.instantiateWonderlandRuntime = void 0), await runtimes[runtimeGlobalId](wasm), webgpuEnabled) {
    let gpu = navigator.gpu, context = null, device = null;
    try {
      let adapter = await gpu.requestAdapter(), features = [...RequiredWebGPUFeatures];
      for (let feature of OptionalWebGPUFeatures)
        adapter.features.has(feature) && features.push(feature);
      device = await adapter.requestDevice({ requiredFeatures: features }), wasm.preinitializedWebGPUDevice = device, context = canvasElement.getContext("webgpu");
    } catch {
      context = null;
    }
    if (context === null)
      return wasm._log.warn(0, "WebGPU initialization failed, falling back to WebGL2."), loadRuntime(runtime, { ...options, webgpu: false });
    context.configure({ device, format: gpu.getPreferredCanvasFormat(), alphaMode: "premultiplied" });
  }
  let engine2 = new WonderlandEngine(wasm, loadingScreenData, renderer);
  return engine2.loadUncompressedImagesAsBitmap = loadUncompressedImagesAsBitmap, await engine2.webxr.init(xrFramebufferScaleFactor, xrOfferSession), engine2.autoResizeCanvas = true, engine2.start(), engine2;
}

// js/game/wle/gfx.js
var warned = /* @__PURE__ */ new Set();
function setActive(o, v) {
  if (!o)
    return;
  o.active = v;
  for (const c of o.children)
    setActive(c, v);
}
var warnOnce = (k, ...a) => {
  if (!warned.has(k)) {
    warned.add(k);
    console.warn(...a);
  }
};
var Gfx = class {
  constructor(engine2) {
    this.engine = engine2;
    this.mats = /* @__PURE__ */ new Map();
    this.templates = {};
  }
  template(name) {
    if (name in this.templates)
      return this.templates[name];
    let T = null;
    try {
      T = this.engine.materials.getTemplate(name);
    } catch (e) {
      warnOnce(name, `pipeline "${name}" missing in the project`, e);
    }
    return this.templates[name] = T;
  }
  // set a material parameter if the pipeline has it (names differ between pipelines)
  static set(mat, name, value) {
    try {
      if (mat.hasParameter && !mat.hasParameter(name))
        return false;
      const f = mat["set" + name[0].toUpperCase() + name.slice(1)];
      if (f) {
        f.call(mat, value);
        return true;
      }
      mat[name] = value;
      return true;
    } catch (e) {
      warnOnce("p" + name, "material parameter failed", name, e);
      return false;
    }
  }
  newMat(pipelines) {
    for (const p of pipelines) {
      const T = this.template(p);
      if (T) {
        try {
          return new T();
        } catch (e) {
          warnOnce("n" + p, "material create failed", p, e);
        }
      }
    }
    return null;
  }
  // lit solid colour
  color(rgba, { shine = 0.08, key = null } = {}) {
    const k = key || "c" + rgba.join(",");
    if (this.mats.has(k))
      return this.mats.get(k);
    const m = this.newMat(["Phong Opaque", "Physical Opaque", "Flat Opaque"]);
    if (m) {
      Gfx.set(m, "diffuseColor", rgba) || Gfx.set(m, "albedoColor", rgba) || Gfx.set(m, "color", rgba);
      Gfx.set(m, "ambientColor", [rgba[0] * 0.35, rgba[1] * 0.35, rgba[2] * 0.35, 1]);
      Gfx.set(m, "specularColor", [shine, shine, shine, 1]);
      Gfx.set(m, "shininess", 12);
    }
    this.mats.set(k, m);
    return m;
  }
  // unlit colour (muzzle flashes, lasers, glowing panels)
  glow(rgba) {
    const k = "g" + rgba.join(",");
    if (this.mats.has(k))
      return this.mats.get(k);
    const m = this.newMat(["Flat Opaque", "Phong Opaque"]);
    if (m) {
      Gfx.set(m, "color", rgba) || Gfx.set(m, "diffuseColor", rgba);
      Gfx.set(m, "ambientColor", rgba);
    }
    this.mats.set(k, m);
    return m;
  }
  // lit textured (canvas or image)
  textured(tex, key, tint = [1, 1, 1, 1]) {
    if (key && this.mats.has(key))
      return this.mats.get(key);
    const m = this.newMat(["Phong Opaque Textured", "Physical Opaque Textured", "Flat Opaque Textured"]);
    if (m) {
      Gfx.set(m, "diffuseTexture", tex) || Gfx.set(m, "albedoTexture", tex) || Gfx.set(m, "flatTexture", tex);
      Gfx.set(m, "diffuseColor", tint);
      Gfx.set(m, "ambientColor", [0.45, 0.45, 0.45, 1]);
      Gfx.set(m, "specularColor", [0.05, 0.05, 0.05, 1]);
    }
    if (key)
      this.mats.set(key, m);
    return m;
  }
  // unlit textured: screens and UI panels
  screen(tex) {
    const m = this.newMat(["Flat Opaque Textured", "Phong Opaque Textured"]);
    if (m) {
      Gfx.set(m, "flatTexture", tex) || Gfx.set(m, "diffuseTexture", tex) && Gfx.set(m, "ambientColor", [1, 1, 1, 1]);
      Gfx.set(m, "color", [1, 1, 1, 1]);
    }
    return m;
  }
  canvasTexture(canvas) {
    try {
      return this.engine.textures.create(canvas);
    } catch (e) {
      warnOnce("tex", "canvas texture failed", e);
      return null;
    }
  }
  mesh(g) {
    const big = g.idx instanceof Uint32Array;
    const m = this.engine.meshes.create({ vertexCount: g.vertexCount, indexData: g.idx, indexType: big ? MeshIndexType.UnsignedInt : MeshIndexType.UnsignedShort });
    m.attribute(MeshAttribute.Position).set(0, g.pos);
    const n = m.attribute(MeshAttribute.Normal);
    if (n)
      n.set(0, g.nrm);
    const t = m.attribute(MeshAttribute.TextureCoordinate);
    if (t)
      t.set(0, g.uv);
    m.update();
    return m;
  }
  node(parent = null, name = "") {
    const o = this.engine.scene.addObject(parent);
    if (name)
      o.name = name;
    return o;
  }
  // object with a mesh component; geo is a Geo or a finished mesh
  draw(parent, geo, mat, name = "") {
    const o = this.node(parent, name);
    if (!geo || !mat)
      return o;
    const mesh = geo.finish ? geo.count ? this.mesh(geo.finish()) : null : geo;
    if (mesh)
      o.addComponent("mesh", { mesh, material: mat });
    return o;
  }
};
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== "undefined" && typeof document === "undefined")
    return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function paint(kind, size = 256) {
  const c = makeCanvas(size, size), g = c.getContext("2d"), r = (a, b) => a + Math.random() * (b - a);
  const fill = (col) => {
    g.fillStyle = col;
    g.fillRect(0, 0, size, size);
  };
  if (kind === "tatami") {
    fill("#b9ad74");
    for (let y = 0; y < size; y += 2) {
      g.fillStyle = `rgba(${r(90, 130) | 0},${r(90, 120) | 0},${r(40, 60) | 0},${r(0.15, 0.35)})`;
      g.fillRect(0, y, size, 1);
    }
    g.fillStyle = "#2b2a1e";
    g.fillRect(0, 0, size, 10);
    g.fillRect(0, size - 10, size, 10);
  } else if (kind === "wood" || kind === "dark" || kind === "crate") {
    const base = kind === "dark" ? [48, 32, 22] : kind === "crate" ? [122, 94, 58] : [132, 96, 60];
    fill(`rgb(${base})`);
    for (let y = 0; y < size; y++) {
      const k = Math.sin(y * 0.21 + Math.sin(y * 0.05) * 3) * 0.5 + 0.5;
      g.fillStyle = `rgba(0,0,0,${0.06 + k * 0.12})`;
      g.fillRect(0, y, size, 1);
    }
    if (kind !== "dark") {
      g.fillStyle = "rgba(0,0,0,0.45)";
      for (let y = 0; y < size; y += size / 4)
        g.fillRect(0, y, size, 3);
    }
    if (kind === "crate") {
      g.strokeStyle = "rgba(40,25,10,0.8)";
      g.lineWidth = 14;
      g.strokeRect(7, 7, size - 14, size - 14);
      g.beginPath();
      g.moveTo(7, 7);
      g.lineTo(size - 7, size - 7);
      g.stroke();
    }
  } else if (kind === "shoji") {
    fill("#e9e4d4");
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(160,150,120,${r(0.02, 0.06)})`;
      g.fillRect(r(0, size), r(0, size), r(2, 12), r(2, 12));
    }
    g.fillStyle = "#3b2a1c";
    const n = 4;
    for (let k = 0; k <= n; k++) {
      g.fillRect(k * size / n - 3, 0, 6, size);
      g.fillRect(0, k * size / n - 3, size, 6);
    }
  } else if (kind === "sand") {
    fill("#8a7350");
    for (let i = 0; i < 3e3; i++) {
      g.fillStyle = `rgba(${r(60, 160) | 0},${r(50, 130) | 0},${r(30, 90) | 0},0.5)`;
      g.fillRect(r(0, size), r(0, size), 2, 2);
    }
  } else if (kind === "concrete" || kind === "house" || kind === "floor") {
    fill(kind === "house" ? "#b8b2a2" : kind === "floor" ? "#7d7a72" : "#9a9890");
    for (let i = 0; i < 2500; i++) {
      const v = r(-40, 40) | 0;
      g.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},0.12)`;
      g.fillRect(r(0, size), r(0, size), r(1, 4), r(1, 4));
    }
    for (let i = 0; i < 6; i++) {
      const x = r(0, size);
      g.fillStyle = "rgba(60,55,45,0.10)";
      g.fillRect(x, 0, r(3, 10), size);
    }
  } else if (kind === "target") {
    fill("#d8cfb0");
    g.fillStyle = "#1b1b1b";
    g.beginPath();
    g.arc(size / 2, size * 0.2, size * 0.12, 0, 7);
    g.fill();
    g.fillRect(size * 0.3, size * 0.34, size * 0.4, size * 0.62);
    g.fillRect(size * 0.2, size * 0.4, size * 0.6, size * 0.25);
    g.strokeStyle = "#d8cfb0";
    g.lineWidth = 3;
    for (const k of [0.08, 0.16, 0.24]) {
      g.beginPath();
      g.arc(size / 2, size * 0.55, size * k, 0, 7);
      g.stroke();
    }
  }
  return c;
}

// js/game/wle/input.js
var blank = () => ({ on: false, pos: [0, 0, 0], quat: [0, 0, 0, 1], trigger: 0, squeeze: 0, a: false, b: false, stickBtn: false, menu: false, stick: [0, 0], prev: {}, src: null });
var BTN = ["trigger", "squeeze", "a", "b", "stickBtn", "menu"];
var Input = class {
  constructor(engine2) {
    this.engine = engine2;
    this.L = blank();
    this.R = blank();
    this.head = { pos: [0, 1.7, 0], quat: [0, 0, 0, 1], on: false };
    this.keys = /* @__PURE__ */ new Set();
    this.pressedKeys = /* @__PURE__ */ new Set();
    this.mouse = { dx: 0, dy: 0, down: false, clicked: false, x: 0, y: 0, locked: false };
    this.floorOffset = 0;
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", (e) => {
        if (!this.keys.has(e.code))
          this.pressedKeys.add(e.code);
        this.keys.add(e.code);
      });
      window.addEventListener("keyup", (e) => this.keys.delete(e.code));
      const cv = engine2.canvas;
      if (cv) {
        cv.addEventListener("mousedown", (e) => {
          if (e.button === 0) {
            this.mouse.down = true;
            this.mouse.clicked = true;
          }
          if (!this.mouse.locked && cv.requestPointerLock && !this.xr)
            cv.requestPointerLock();
        });
        window.addEventListener("mouseup", (e) => {
          if (e.button === 0)
            this.mouse.down = false;
        });
        window.addEventListener("mousemove", (e) => {
          if (this.mouse.locked) {
            this.mouse.dx += e.movementX;
            this.mouse.dy += e.movementY;
          }
          this.mouse.x = e.clientX;
          this.mouse.y = e.clientY;
        });
        document.addEventListener("pointerlockchange", () => {
          this.mouse.locked = document.pointerLockElement === cv;
        });
      }
    }
  }
  get xr() {
    return !!(this.engine.xr && this.engine.xr.session);
  }
  update() {
    for (const h of [this.L, this.R]) {
      for (const k of BTN)
        h.prev[k] = h[k] > 0.5 || h[k] === true;
      h.on = false;
    }
    const xr = this.engine.xr, frame = xr && xr.frame, space = xr && xr.currentReferenceSpace;
    if (!frame || !space)
      return;
    const vp = frame.getViewerPose(space);
    if (vp) {
      const t = vp.transform;
      this.head.pos = [t.position.x, t.position.y + this.floorOffset, t.position.z];
      this.head.quat = [t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w];
      this.head.on = true;
    }
    this.eyes = vp && vp.views ? Array.from(vp.views, (v) => [v.transform.position.x, v.transform.position.y + this.floorOffset, v.transform.position.z]) : [];
    for (const src of xr.session.inputSources) {
      const h = src.handedness === "left" ? this.L : src.handedness === "right" ? this.R : null;
      if (!h)
        continue;
      h.src = src;
      const gp = src.gripSpace && frame.getPose(src.gripSpace, space), rp = frame.getPose(src.targetRaySpace, space);
      const pp = gp || rp;
      if (!pp)
        continue;
      h.on = true;
      h.pos = [pp.transform.position.x, pp.transform.position.y + this.floorOffset, pp.transform.position.z];
      const o = (rp || pp).transform.orientation;
      h.quat = [o.x, o.y, o.z, o.w];
      const g = src.gamepad;
      if (!g)
        continue;
      const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), v = (i) => g.buttons[i] ? g.buttons[i].value : 0;
      h.trigger = v(0);
      h.squeeze = v(1);
      h.stickBtn = b(3);
      h.a = b(4);
      h.b = b(5);
      h.menu = b(6) || src.handedness === "left" && b(12);
      h.stick = [g.axes[2] || 0, g.axes[3] || 0];
    }
  }
  down(h, k) {
    return h[k] === true || h[k] > 0.5;
  }
  pressed(h, k) {
    return this.down(h, k) && !h.prev[k];
  }
  released(h, k) {
    return !this.down(h, k) && h.prev[k];
  }
  key(c) {
    return this.keys.has(c);
  }
  keyPressed(c) {
    return this.pressedKeys.has(c);
  }
  endFrame() {
    this.pressedKeys.clear();
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    this.mouse.clicked = false;
  }
  haptic(h, v = 0.6, ms = 40) {
    try {
      const a = h.src && h.src.gamepad && h.src.gamepad.hapticActuators;
      if (a && a[0])
        a[0].pulse(v, ms);
    } catch (e) {
    }
  }
};

// js/game/wle/audio.js
var Sfx = class {
  constructor(base = "assets/sfx/") {
    this.base = base;
    this.buf = /* @__PURE__ */ new Map();
    this.ctx = null;
    this.vol = 0.9;
  }
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
        this.out = this.ctx.createGain();
        this.out.gain.value = this.vol;
        this.out.connect(this.ctx.destination);
      } catch (e) {
        return;
      }
    }
    if (this.ctx.state === "suspended")
      this.ctx.resume();
  }
  async load(names) {
    this.unlock();
    if (!this.ctx)
      return;
    await Promise.all(names.map(async (n) => {
      try {
        const r = await fetch(this.base + n + ".mp3");
        this.buf.set(n, await this.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch (e) {
        console.warn("sound", n, e);
      }
    }));
  }
  listener(pos, fwd, up = [0, 1, 0]) {
    if (!this.ctx)
      return;
    const L = this.ctx.listener, t = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setValueAtTime(pos[0], t);
      L.positionY.setValueAtTime(pos[1], t);
      L.positionZ.setValueAtTime(pos[2], t);
      L.forwardX.setValueAtTime(fwd[0], t);
      L.forwardY.setValueAtTime(fwd[1], t);
      L.forwardZ.setValueAtTime(fwd[2], t);
      L.upX.setValueAtTime(up[0], t);
      L.upY.setValueAtTime(up[1], t);
      L.upZ.setValueAtTime(up[2], t);
    } else if (L.setPosition) {
      L.setPosition(...pos);
      L.setOrientation(...fwd, ...up);
    }
  }
  // name may be an array (random pick); pos: world position for 3D, or null for 2D
  play(name, pos = null, gain = 1, rate = 1) {
    if (!this.ctx)
      return;
    const n = Array.isArray(name) ? name[Math.random() * name.length | 0] : name, b = this.buf.get(n);
    if (!b)
      return;
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const gn = this.ctx.createGain();
    gn.gain.value = gain;
    s.connect(gn);
    if (pos) {
      const p = this.ctx.createPanner();
      p.panningModel = "HRTF";
      p.distanceModel = "inverse";
      p.refDistance = 2;
      p.rolloffFactor = 1.1;
      p.maxDistance = 400;
      if (p.positionX) {
        p.positionX.value = pos[0];
        p.positionY.value = pos[1];
        p.positionZ.value = pos[2];
      } else
        p.setPosition(...pos);
      gn.connect(p);
      p.connect(this.out);
    } else
      gn.connect(this.out);
    s.start();
    return s;
  }
  // a low droning tone for the countdown and the menu (synthesised, no file)
  hum(on) {
    if (!this.ctx)
      return;
    if (on && !this.humNode) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = "sawtooth";
      o.frequency.value = 55;
      g.gain.value = 0.025;
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 220;
      o.connect(f);
      f.connect(g);
      g.connect(this.out);
      o.start();
      this.humNode = { o, g };
    } else if (!on && this.humNode) {
      try {
        this.humNode.o.stop();
      } catch (e) {
      }
      this.humNode = null;
    }
  }
};
var SFX_LIST = [
  "rifle_1",
  "rifle_2",
  "rifle_far",
  "pistol_1",
  "pistol_2",
  "magin",
  "magout_1",
  "magout_2",
  "rack",
  "pistol_magin_1",
  "pistol_magout_1",
  "pistol_rack",
  "impact_1",
  "impact_2",
  "impact_3",
  "impact_4",
  "hurt_1",
  "hurt_2",
  "hurt_3",
  "boom_1",
  "boom_2",
  "ui_1",
  "ui_2",
  "click",
  "ok",
  "error",
  "step_concrete_1",
  "step_concrete_2",
  "step_concrete_3",
  "step_concrete_4",
  "step_wood_1",
  "step_wood_2",
  "step_wood_3",
  "step_wood_4",
  "power_1",
  "power_2",
  "unlock",
  "kick_1",
  "kick_2",
  "clink_1",
  "snip_1"
];

// js/game/math.js
var add = (a, b, o = [0, 0, 0]) => {
  o[0] = a[0] + b[0];
  o[1] = a[1] + b[1];
  o[2] = a[2] + b[2];
  return o;
};
var sub = (a, b, o = [0, 0, 0]) => {
  o[0] = a[0] - b[0];
  o[1] = a[1] - b[1];
  o[2] = a[2] - b[2];
  return o;
};
var scale = (a, s, o = [0, 0, 0]) => {
  o[0] = a[0] * s;
  o[1] = a[1] * s;
  o[2] = a[2] * s;
  return o;
};
var addScaled = (a, b, s, o = [0, 0, 0]) => {
  o[0] = a[0] + b[0] * s;
  o[1] = a[1] + b[1] * s;
  o[2] = a[2] + b[2] * s;
  return o;
};
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross = (a, b, o = [0, 0, 0]) => {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
  o[0] = x;
  o[1] = y;
  o[2] = z;
  return o;
};
var len = (a) => Math.hypot(a[0], a[1], a[2]);
var dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
var distXZ = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
var norm = (a, o = [0, 0, 0]) => {
  const l = len(a) || 1;
  return scale(a, 1 / l, o);
};
var lerp = (a, b, t, o = [0, 0, 0]) => {
  o[0] = a[0] + (b[0] - a[0]) * t;
  o[1] = a[1] + (b[1] - a[1]) * t;
  o[2] = a[2] + (b[2] - a[2]) * t;
  return o;
};
var clamp2 = (x, a, b) => x < a ? a : x > b ? b : x;
var forward = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];
var right = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];
var yawOf = (dir) => Math.atan2(-dir[0], -dir[2]);
var wrapAngle = (a) => {
  while (a > Math.PI)
    a -= 2 * Math.PI;
  while (a < -Math.PI)
    a += 2 * Math.PI;
  return a;
};
var qyaw = (yaw, o = [0, 0, 0, 1]) => {
  o[0] = 0;
  o[1] = Math.sin(yaw / 2);
  o[2] = 0;
  o[3] = Math.cos(yaw / 2);
  return o;
};
var qaxis = (ax, ang, o = [0, 0, 0, 1]) => {
  const s = Math.sin(ang / 2), l = len(ax) || 1;
  o[0] = ax[0] / l * s;
  o[1] = ax[1] / l * s;
  o[2] = ax[2] / l * s;
  o[3] = Math.cos(ang / 2);
  return o;
};
var qmul = (a, b, o = [0, 0, 0, 1]) => {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3];
  o[0] = aw * bx + ax * bw + ay * bz - az * by;
  o[1] = aw * by - ax * bz + ay * bw + az * bx;
  o[2] = aw * bz + ax * by - ay * bx + az * bw;
  o[3] = aw * bw - ax * bx - ay * by - az * bz;
  return o;
};
var qconj = (q, o = [0, 0, 0, 1]) => {
  o[0] = -q[0];
  o[1] = -q[1];
  o[2] = -q[2];
  o[3] = q[3];
  return o;
};
var qnorm = (q, o = q) => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  o[0] = q[0] / l;
  o[1] = q[1] / l;
  o[2] = q[2] / l;
  o[3] = q[3] / l;
  return o;
};
var qrot = (q, v, o = [0, 0, 0]) => {
  const x = v[0], y = v[1], z = v[2], qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  o[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
  o[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
  o[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  return o;
};
var qfromTo = (a, b, o = [0, 0, 0, 1]) => {
  const d = dot(a, b);
  if (d < -0.999999) {
    let ax = cross([1, 0, 0], a);
    if (len(ax) < 1e-6)
      ax = cross([0, 1, 0], a);
    return qaxis(ax, Math.PI, o);
  }
  const c = cross(a, b);
  o[0] = c[0];
  o[1] = c[1];
  o[2] = c[2];
  o[3] = 1 + d;
  return qnorm(o);
};
var qlook = (fwd, up = [0, 1, 0], o = [0, 0, 0, 1]) => {
  const z = norm(scale(fwd, -1));
  let x = cross(up, z);
  if (len(x) < 1e-6)
    x = cross([1, 0, 0], z);
  norm(x, x);
  const y = cross(z, x);
  const m00 = x[0], m11 = y[1], m22 = z[2], tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    o[3] = s / 4;
    o[0] = (y[2] - z[1]) / s;
    o[1] = (z[0] - x[2]) / s;
    o[2] = (x[1] - y[0]) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    o[3] = (y[2] - z[1]) / s;
    o[0] = s / 4;
    o[1] = (y[0] + x[1]) / s;
    o[2] = (z[0] + x[2]) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    o[3] = (z[0] - x[2]) / s;
    o[0] = (y[0] + x[1]) / s;
    o[1] = s / 4;
    o[2] = (z[1] + y[2]) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    o[3] = (x[1] - y[0]) / s;
    o[0] = (z[0] + x[2]) / s;
    o[1] = (z[1] + y[2]) / s;
    o[2] = s / 4;
  }
  return qnorm(o);
};
function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
function ikElbow(S, T, a, b, P) {
  const d = sub(T, S), L = clamp2(len(d), 1e-4, a + b - 1e-4), dn = norm(d);
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  const toP = sub(P, S);
  const perp = sub(toP, scale(dn, dot(toP, dn)));
  const pn = len(perp) > 1e-6 ? norm(perp) : norm(cross(dn, [1, 0, 0]));
  return add(addScaled(S, dn, x), scale(pn, h));
}

// js/game/geo.js
var Geo = class {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.i = [];
  }
  get count() {
    return this.p.length / 3;
  }
  // a flat quad p0..p3 (counter-clockwise seen from the front); uv in metres / tile
  quad(p0, p1, p2, p3, tile = 1, uv0 = null) {
    const n = norm(cross(sub(p1, p0), sub(p3, p0))), b = this.count;
    const ax = Math.abs(n[0]) > Math.abs(n[1]) && Math.abs(n[0]) > Math.abs(n[2]) ? 0 : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
    for (const p of [p0, p1, p2, p3]) {
      this.p.push(p[0], p[1], p[2]);
      this.n.push(n[0], n[1], n[2]);
      if (uv0)
        continue;
      const u = ax === 0 ? p[2] * Math.sign(n[0]) : p[0] * (ax === 1 ? 1 : -Math.sign(n[2])), v = ax === 1 ? p[2] : p[1];
      this.t.push(u / tile, -v / tile);
    }
    if (uv0)
      this.t.push(...uv0);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    return this;
  }
  // axis-aligned box; skip: set of faces to leave out ('top','bottom','px','nx','pz','nz')
  box(min, max, tile = 1, skip = null) {
    const [x0, y0, z0] = min, [x1, y1, z1] = max, s = (f) => !(skip && skip.includes(f));
    if (s("top"))
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tile);
    if (s("bottom"))
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], tile);
    if (s("pz"))
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tile);
    if (s("nz"))
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], tile);
    if (s("px"))
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], tile);
    if (s("nx"))
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], tile);
    return this;
  }
  // box rotated about Y by yaw around its centre c, size sz
  obox(c, sz, yaw, tile = 1) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), hx = sz[0] / 2, hy = sz[1] / 2, hz = sz[2] / 2;
    const P = (x, y, z) => [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs];
    const v = [P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz), P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz)];
    this.quad(v[0], v[1], v[2], v[3], tile);
    this.quad(v[4], v[5], v[6], v[7], tile);
    this.quad(v[1], v[4], v[7], v[2], tile);
    this.quad(v[5], v[0], v[3], v[6], tile);
    this.quad(v[3], v[2], v[7], v[6], tile);
    this.quad(v[5], v[4], v[1], v[0], tile);
    return this;
  }
  // upright cylinder (or cone when r1 differs) centred on c at its base
  cyl(c, r0, h, seg = 12, r1 = r0, tile = 1) {
    const b = this.count;
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      this.p.push(c[0] + x * r0, c[1], c[2] + z * r0, c[0] + x * r1, c[1] + h, c[2] + z * r1);
      this.n.push(x, 0, z, x, 0, z);
      this.t.push(k / seg * Math.PI * 2 * r0 / tile, 0, k / seg * Math.PI * 2 * r0 / tile, -h / tile);
    }
    for (let k = 0; k < seg; k++) {
      const a = b + 2 * k;
      this.i.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
    const top = this.count;
    this.p.push(c[0], c[1] + h, c[2]);
    this.n.push(0, 1, 0);
    this.t.push(0, 0);
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2;
      this.p.push(c[0] + Math.sin(a) * r1, c[1] + h, c[2] + Math.cos(a) * r1);
      this.n.push(0, 1, 0);
      this.t.push(Math.sin(a) * r1 / tile, Math.cos(a) * r1 / tile);
    }
    for (let k = 0; k < seg; k++)
      this.i.push(top, top + 1 + k, top + 2 + k);
    return this;
  }
  // flat ring on the ground (target rings, landing-zone circle)
  ring(c, r0, r1, seg = 32, y = 0) {
    const b = this.count;
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, s = Math.sin(a), co = Math.cos(a);
      this.p.push(c[0] + s * r0, c[1] + y, c[2] + co * r0, c[0] + s * r1, c[1] + y, c[2] + co * r1);
      this.n.push(0, 1, 0, 0, 1, 0);
      this.t.push(k / seg, 0, k / seg, 1);
    }
    for (let k = 0; k < seg; k++) {
      const a = b + 2 * k;
      this.i.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    return this;
  }
  finish() {
    const vc = this.count;
    return { vertexCount: vc, pos: new Float32Array(this.p), nrm: new Float32Array(this.n), uv: new Float32Array(this.t), idx: vc > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) };
  }
};

// js/game/wle/ui.js
var GLYPHS = "\u30A2\u30A4\u30A6\u30A8\u30AA\u30AB\u30AD\u30AF\u30B1\u30B3\u30B5\u30B7\u30B9\u30BB\u30BD\u30BF\u30C1\u30C4\u30C6\u30C8\u30CA\u30CB\u30CC\u30CD\u30CE\u30CF\u30D2\u30D5\u30D8\u30DB\u30DE\u30DF\u30E0\u30E1\u30E2\u30E4\u30E6\u30E8\u30E9\u30EA\u30EB\u30EC\u30ED\u30EF\u30F30123456789ABCDEF";
var GREEN = "#35ff6b";
var DIM = "#0f7a2c";
var Panel = class {
  constructor(gfx, parent, w, h, px = 1024, name = "panel") {
    this.w = w;
    this.h = h;
    this.cw = px;
    this.ch = Math.round(px * h / w);
    this.canvas = makeCanvas(this.cw, this.ch);
    this.g = this.canvas.getContext("2d");
    this.tex = gfx.canvasTexture(this.canvas);
    this.mat = this.tex ? gfx.screen(this.tex) : gfx.glow([0, 0.2, 0, 1]);
    const geo = new Geo();
    geo.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], 1, [0, 0, 1, 0, 1, 1, 0, 1]);
    this.obj = gfx.draw(parent, geo, this.mat, name);
    this.dirty = true;
    this.visible = true;
  }
  place(pos, yaw) {
    this.obj.setPositionWorld(pos);
    this.obj.setRotationWorld(qyaw(yaw));
    return this;
  }
  show(v) {
    if (v !== this.visible) {
      this.visible = v;
      setActive(this.obj, v);
    }
  }
  flush() {
    if (this.dirty && this.tex) {
      try {
        this.tex.update();
      } catch (e) {
      }
    }
    this.dirty = false;
  }
  // world ray -> canvas pixel {x, y, t} or null
  hit(o, d) {
    if (!this.visible)
      return null;
    const q = this.obj.getRotationWorld([0, 0, 0, 1]), p = this.obj.getPositionWorld([0, 0, 0]), iq = qconj(q);
    const lo = qrot(iq, sub(o, p)), ld = qrot(iq, d);
    if (ld[2] >= -1e-6 || lo[2] <= 0)
      return null;
    const t = -lo[2] / ld[2], x = lo[0] + ld[0] * t, y = lo[1] + ld[1] * t;
    if (Math.abs(x) > this.w / 2 || Math.abs(y) > this.h / 2)
      return null;
    return { x: (x / this.w + 0.5) * this.cw, y: (0.5 - y / this.h) * this.ch, t };
  }
  text(s, x, y, size, color = GREEN, align = "left", font = "monospace") {
    const g = this.g;
    g.font = `bold ${size}px ${font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(s, x, y);
  }
};
var MatrixMenu = class extends Panel {
  constructor(gfx, parent, w, h) {
    super(gfx, parent, w, h, 1024, "matrix-menu");
    this.cols = Array.from({ length: Math.ceil(this.cw / 18) }, () => ({ y: Math.random() * -this.ch, v: 60 + Math.random() * 160 }));
    this.rain = makeCanvas(this.cw, this.ch);
    this.rg = this.rain.getContext("2d");
    this.rg.fillStyle = "#000";
    this.rg.fillRect(0, 0, this.cw, this.ch);
    this.page = "main";
    this.items = [];
    this.hover = -1;
    this.code = "";
    this.status = "";
    this.title = "NINETIES ACTION HERO";
    this.sub = "SELECT YOUR MISSION";
    this.acc = 0;
    this.info = [];
  }
  setItems(items) {
    this.items = items;
    this.dirty = true;
  }
  update(dt) {
    this.acc += dt;
    if (this.acc < 1 / 15 || !this.visible)
      return;
    const step = this.acc;
    this.acc = 0;
    const g = this.rg;
    g.fillStyle = "rgba(0,0,0,0.12)";
    g.fillRect(0, 0, this.cw, this.ch);
    g.font = "bold 18px monospace";
    this.cols.forEach((c, i) => {
      c.y += c.v * step;
      if (c.y > this.ch + 40) {
        c.y = -Math.random() * 300;
        c.v = 60 + Math.random() * 160;
      }
      g.fillStyle = "#c8ffd4";
      g.fillText(GLYPHS[Math.random() * GLYPHS.length | 0], i * 18, c.y);
      g.fillStyle = "#1fbf4c";
      g.fillText(GLYPHS[Math.random() * GLYPHS.length | 0], i * 18, c.y - 20);
    });
    this.draw();
  }
  layout() {
    if (this.items.length && this.items[0].cell) {
      const cols = 8, cw = 96, chh = 64, x0 = (this.cw - cols * (cw + 10)) / 2;
      return this.items.map((it, i) => ({ x: x0 + i % cols * (cw + 10), y: 180 + Math.floor(i / cols) * (chh + 10), w: cw, h: chh }));
    }
    const n = this.items.length, top = 190, bw = this.cw * 0.62, bh = Math.min(70, (this.ch - top - 80) / Math.max(1, n) - 12);
    return this.items.map((it, i) => ({ x: (this.cw - bw) / 2, y: top + i * (bh + 12), w: bw, h: bh }));
  }
  draw() {
    const g = this.g;
    g.drawImage(this.rain, 0, 0);
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.fillRect(0, 0, this.cw, this.ch);
    g.shadowColor = GREEN;
    g.shadowBlur = 14;
    this.text(this.title, this.cw / 2, 70, 52, "#d8ffe0", "center");
    g.shadowBlur = 0;
    this.text(this.sub, this.cw / 2, 125, 24, GREEN, "center");
    this.layout().forEach((r, i) => {
      const it = this.items[i], hot = i === this.hover && !it.disabled;
      g.fillStyle = hot ? "rgba(53,255,107,0.28)" : "rgba(0,30,8,0.75)";
      g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = it.disabled ? "#0b4a1b" : hot ? "#c8ffd4" : GREEN;
      g.lineWidth = hot ? 4 : 2;
      g.strokeRect(r.x, r.y, r.w, r.h);
      if (it.cell)
        this.text(it.label, r.x + r.w / 2, r.y + r.h / 2, 34, hot ? "#ffffff" : GREEN, "center");
      else
        this.text((hot ? "> " : "") + it.label, r.x + 24, r.y + r.h / 2, Math.min(30, r.h * 0.5), it.disabled ? "#1d6b33" : hot ? "#ffffff" : GREEN);
      if (it.note)
        this.text(it.note, r.x + r.w - 20, r.y + r.h / 2, 20, DIM, "right");
    });
    this.info.forEach((s, i) => this.text(s, 30, this.ch - 30 - i * 30, 20, DIM));
    if (this.status)
      this.text(this.status, this.cw - 30, this.ch - 30, 22, GREEN, "right");
    this.dirty = true;
  }
  // pointer at canvas pixel (or null); click: trigger pressed this frame. Returns the clicked item or null.
  pointer(px, click) {
    let h = -1;
    if (px)
      this.layout().forEach((r, i) => {
        if (px.x >= r.x && px.x <= r.x + r.w && px.y >= r.y && px.y <= r.y + r.h)
          h = i;
      });
    if (h !== this.hover) {
      this.hover = h;
      this.draw();
    }
    if (click && h >= 0 && !this.items[h].disabled)
      return this.items[h];
    return null;
  }
};
var TextPanel = class extends Panel {
  constructor(gfx, parent, w, h, px = 512, name = "text") {
    super(gfx, parent, w, h, px, name);
    this.lines = null;
  }
  set(lines, { bg = "rgba(0,12,4,0.88)", color = GREEN, size = 0, bar = null, center = false } = {}) {
    const key = JSON.stringify([lines, bar, color]);
    if (key === this.lines)
      return;
    this.lines = key;
    const g = this.g;
    g.clearRect(0, 0, this.cw, this.ch);
    g.fillStyle = bg;
    g.fillRect(0, 0, this.cw, this.ch);
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.strokeRect(2, 2, this.cw - 4, this.ch - 4);
    const n = lines.length, s = size || Math.min(this.ch / (n + 0.6) * 0.72, this.cw / 14);
    lines.forEach((l, i) => this.text(l, center ? this.cw / 2 : 16, (i + 0.8) * this.ch / (n + 0.6), s, i === 0 ? "#d8ffe0" : color, center ? "center" : "left"));
    if (bar !== null) {
      g.fillStyle = "#0b3315";
      g.fillRect(16, this.ch - 22, this.cw - 32, 12);
      g.fillStyle = color;
      g.fillRect(16, this.ch - 22, (this.cw - 32) * Math.max(0, Math.min(1, bar)), 12);
    }
    this.dirty = true;
  }
};

// js/game/wle/chars.js
var N = (s) => s.replace(/_\d+$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
var MIXAMO = {
  hips: "mixamorighips",
  spine: "mixamorigspine1",
  neck: "mixamorigneck",
  head: "mixamorighead",
  upL: "mixamorigleftarm",
  foreL: "mixamorigleftforearm",
  handL: "mixamoriglefthand",
  upR: "mixamorigrightarm",
  foreR: "mixamorigrightforearm",
  handR: "mixamorigrighthand",
  thighL: "mixamorigleftupleg",
  shinL: "mixamorigleftleg",
  footL: "mixamorigleftfoot",
  thighR: "mixamorigrightupleg",
  shinR: "mixamorigrightleg",
  footR: "mixamorigrightfoot"
};
var RIGS = {
  hero: { file: "assets/models/hero.glb", k: 1, roles: MIXAMO },
  boss: { file: "assets/models/boss.glb", k: 1.78 / 1.6365, roles: MIXAMO },
  thug: { file: "assets/models/thug.glb", k: 1.8 / 185.155, roles: { hips: "hip", spine: "chest", neck: "neck", head: "head", upL: "larm", foreL: "lelbow", handL: "lwrist", upR: "rarm", foreR: "relbow", handR: "rwrist", thighL: "lleg", shinL: "lknee", footL: "lankle", thighR: "rleg", shinR: "rknee", footR: "rankle" } },
  gunman: { file: "assets/models/gunman.glb", k: 1.78 / 0.019466, roles: { hips: "roothips", spine: "spineupper1", neck: "headnecklower", head: "headneckupper", upL: "armleftshoulder2", foreL: "armleftelbow", handL: "armleftwrist", upR: "armrightshoulder2", foreR: "armrightelbow", handR: "armrightwrist", thighL: "legleftthigh", shinL: "legleftknee", footL: "legleftankle", thighR: "legrightthigh", shinR: "legrightknee", footR: "legrightankle" } }
};
var RIFLE = { file: "assets/models/rifle.glb", k: 85e-4, offset: [0, 0.055, -0.16], muzzle: [0, 0.117, -0.62], fore: [0, 0.02, -0.3], well: [0, -0.04, -0.13], rack: [0, 0.138, 0], light: [0, 0.16, -0.45], win: { y: 0.185, hx: 0.017, hy: 0.012, z: -0.075 }, sight: [0, 0.155, 0] };
var PISTOL = { file: "assets/models/pistol.glb", k: 85e-4, offset: [0, 0.034, -0.026], muzzle: [0, 0.051, -0.17], well: [0, -0.035, 0.012], rack: [0, 0.046, 0.022], light: [0, 0.028, -0.07], win: { y: 0.062, hx: 5e-3, hy: 35e-4, z: 0 }, sight: [0, 0.067, 0], tilt: -0.3 };
var ARM_STRETCH = 1.75;
var DOWN = [0, -1, 0];
function aim(bone, child, dir) {
  const p = bone.getPositionWorld([0, 0, 0]), c = child.getPositionWorld([0, 0, 0]), cur = sub(c, p), l = Math.hypot(cur[0], cur[1], cur[2]);
  if (l < 1e-6)
    return;
  const q = qfromTo(scale(cur, 1 / l), norm(dir));
  bone.setRotationWorld(qmul(q, bone.getRotationWorld([0, 0, 0, 1])));
}
var Character = class {
  // prefab: loaded glTF (engine.loadGLTF); kind: key of RIGS
  constructor(gfx, prefab, kind, parent = null) {
    this.kind = kind;
    this.rig = RIGS[kind];
    this.gfx = gfx;
    this.root = gfx.node(parent, kind);
    this.holder = gfx.node(this.root, kind + "-model");
    const k = this.rig.k;
    this.holder.setScalingLocal([k, k, k]);
    this.holder.setRotationLocal(qyaw(Math.PI));
    const inst = gfx.engine.scene.instantiate(prefab).root, t = inst.getTransformLocal(new Float32Array(8));
    inst.parent = this.holder;
    inst.setTransformLocal(t);
    this.inst = inst;
    const byName = /* @__PURE__ */ new Map();
    const walk = (o) => {
      const n = N(o.name || "");
      if (n && !byName.has(n))
        byName.set(n, o);
      for (const c of o.children)
        walk(c);
    };
    walk(inst);
    this.b = {};
    this.ok = true;
    for (const [role, name] of Object.entries(this.rig.roles)) {
      this.b[role] = byName.get(name) || null;
      if (!this.b[role] && !["spine", "neck"].includes(role))
        this.ok = false;
    }
    if (!this.ok)
      console.warn("character rig incomplete", kind, Object.entries(this.b).filter(([, v]) => !v).map(([k2]) => k2));
    this.len = {};
    if (this.ok)
      for (const s of ["L", "R"]) {
        const u = this.b["up" + s].getPositionWorld([0, 0, 0]), f = this.b["fore" + s].getPositionWorld([0, 0, 0]), h = this.b["hand" + s].getPositionWorld([0, 0, 0]);
        const th = this.b["thigh" + s].getPositionWorld([0, 0, 0]), sh = this.b["shin" + s].getPositionWorld([0, 0, 0]), ft = this.b["foot" + s].getPositionWorld([0, 0, 0]);
        this.len["arm" + s] = [dist(u, f), dist(f, h)];
        this.len["leg" + s] = [dist(th, sh), dist(sh, ft)];
      }
    this.fall = 0;
    this.visible = true;
    this.fingers = { L: {}, R: {} };
    for (const [side, nm] of [["L", "left"], ["R", "right"]])
      for (const f of ["index", "middle", "ring", "pinky", "thumb"]) {
        const ch = [1, 2, 3, 4].map((k2) => byName.get(`mixamorig${nm}hand${f}${k2}`));
        if (ch.every(Boolean))
          this.fingers[side][f] = ch;
      }
    this.hasFingers = ["L", "R"].every((s2) => ["index", "middle", "pinky"].every((f) => this.fingers[s2][f]));
  }
  // hand frame from the bones: forward = wrist to middle knuckle, palm = the side the fingers curl towards
  handFrame(s) {
    const F = this.fingers[s], h = this.b["hand" + s].getPositionWorld([0, 0, 0]);
    const fwd = norm(sub(F.middle[0].getPositionWorld([0, 0, 0]), h)), across = norm(sub(F.index[0].getPositionWorld([0, 0, 0]), F.pinky[0].getPositionWorld([0, 0, 0])));
    const palm = norm(cross(fwd, across));
    if (s === "L")
      scale(palm, -1, palm);
    return { fwd, palm };
  }
  // turn the hand so its forward and palm point along the given world directions
  orientHand(s, fwd, palm) {
    const hand = this.b["hand" + s];
    if (!hand || !this.hasFingers)
      return;
    const cur = this.handFrame(s), q1 = qfromTo(cur.fwd, norm(fwd)), p1 = qrot(q1, cur.palm), f = norm(fwd);
    const a = norm(sub(p1, scale(f, dot(p1, f)))), b = norm(sub(palm, scale(f, dot(palm, f))));
    const ang = Math.atan2(dot(cross(a, b), f), dot(a, b)), q = qmul(qaxis(f, ang), q1);
    hand.setRotationWorld(qmul(q, hand.getRotationWorld([0, 0, 0, 1])));
  }
  // curl the fingers once into a grip (local rotations persist while the arm is posed every frame).
  // amount per joint in radians; trigger: how far the index finger curls (0..1 of the others)
  grip(s, amount = [0.95, 1.15, 0.8], trigger = 0.55) {
    if (!this.hasFingers || this.gripped && this.gripped[s])
      return;
    (this.gripped = this.gripped || {})[s] = true;
    const { fwd, palm } = this.handFrame(s), axis = norm(cross(fwd, palm));
    for (const [f, ch] of Object.entries(this.fingers[s])) {
      if (f === "thumb") {
        for (let k = 0; k < 2; k++) {
          const j = ch[k + 1];
          j.setRotationWorld(qmul(qaxis(fwd, (s === "R" ? 1 : -1) * 0.35), j.getRotationWorld([0, 0, 0, 1])));
        }
        continue;
      }
      const k0 = f === "index" ? trigger : 1;
      for (let k = 0; k < 3; k++) {
        const j = ch[k], tip0 = ch[3].getPositionWorld([0, 0, 0]), base = ch[0].getPositionWorld([0, 0, 0]);
        let q = qaxis(axis, amount[k] * k0);
        const test = qrot(q, sub(tip0, j.getPositionWorld([0, 0, 0])));
        if (dot(test, palm) < dot(sub(tip0, j.getPositionWorld([0, 0, 0])), palm))
          q = qaxis(axis, -amount[k] * k0);
        j.setRotationWorld(qmul(q, j.getRotationWorld([0, 0, 0, 1])));
      }
    }
  }
  // put hand s on a grip: point is where the palm closes, q the gun's world rotation (barrel along -Z), side +1 right hand / -1 left
  holdGrip(s, point, q, pole) {
    const sg = s === "R" ? 1 : -1, wrist = add(point, qrot(q, [sg * 0.03, 0.025, 0.085]));
    this.reach(s, wrist, pole);
    this.orientHand(s, qrot(q, norm([sg * 0.25, -0.3, -0.92])), qrot(q, [-sg, 0, 0]));
  }
  // an empty hand at a controller pose (q: aim orientation)
  openHand(s, pos, q, pole) {
    const sg = s === "R" ? 1 : -1;
    this.reach(s, add(pos, qrot(q, [0, 0, 0.07])), pole);
    this.orientHand(s, qrot(q, [0, -0.2, -1]), qrot(q, [-sg, 0, 0]));
  }
  setVisible(v) {
    if (this.visible === v)
      return;
    this.visible = v;
    setActive(this.root, v);
  }
  place(pos, yaw) {
    this.yaw = yaw;
    this.root.setPositionWorld(pos);
    this.root.setRotationWorld(qyaw(yaw));
    this.pos = pos;
  }
  hideHead() {
    if (this.b.head)
      this.b.head.setScalingLocal([1e-3, 1e-3, 1e-3]);
  }
  // own body: the camera sits in the head
  legs(walkPhase = 0, moving = false) {
    if (!this.ok)
      return;
    const f = forward(this.yaw), r = right(this.yaw);
    for (const [s, ph] of [["L", 0], ["R", Math.PI]]) {
      const sw = moving ? Math.sin(walkPhase + ph) * 0.45 : 0, bend = moving ? Math.max(0, -Math.cos(walkPhase + ph)) * 0.7 : 0.03;
      const th = addScaled(scale(DOWN, Math.cos(sw)), f, Math.sin(sw));
      aim(this.b["thigh" + s], this.b["shin" + s], th);
      const a = sw - bend;
      aim(this.b["shin" + s], this.b["foot" + s], addScaled(scale(DOWN, Math.cos(a)), f, Math.sin(a)));
    }
  }
  kneel() {
    if (!this.ok)
      return;
    const f = forward(this.yaw);
    for (const s of ["L", "R"]) {
      aim(this.b["thigh" + s], this.b["shin" + s], addScaled(DOWN, f, 0.25));
      aim(this.b["shin" + s], this.b["foot" + s], addScaled(scale(f, -1), DOWN, 0.15));
    }
  }
  // hand on side s ('L' | 'R') reaches target T (world), elbow pulled towards pole P
  reach(s, T, P) {
    if (!this.ok)
      return;
    const up = this.b["up" + s], fore = this.b["fore" + s], hand = this.b["hand" + s];
    let [a, b] = this.len["arm" + s];
    const S = up.getPositionWorld([0, 0, 0]);
    if (this.stretchArms) {
      const d = dist(S, T), L = a + b, now = typeof performance !== "undefined" ? performance.now() / 1e3 : 0, dt = Math.min(0.1, Math.max(0, now - (this.reachT || now)));
      this.reachT = now;
      this.armReach = Math.max(d < L * 1.3 ? d : 0, (this.armReach ?? L * 1.1) - dt * 0.02);
      const k = Math.min(ARM_STRETCH, Math.max(1, this.armReach * 0.97 / L, d / (L - 4e-3)));
      this.rest = this.rest || {};
      if (!this.rest[s])
        this.rest[s] = { up: Array.from(up.getScalingLocal([0, 0, 0])), hand: Array.from(hand.getScalingLocal([0, 0, 0])) };
      const r = this.rest[s];
      up.setScalingLocal(r.up.map((v) => v * k));
      hand.setScalingLocal(r.hand.map((v) => v / k));
      a *= k;
      b *= k;
    }
    const E = ikElbow(S, T, a, b, P);
    aim(up, fore, sub(E, S));
    aim(fore, hand, sub(T, fore.getPositionWorld([0, 0, 0])));
  }
  armsDown() {
    if (!this.ok)
      return;
    const r = right(this.yaw), f = forward(this.yaw);
    for (const [s, sg] of [["L", -1], ["R", 1]]) {
      const S = this.b["up" + s].getPositionWorld([0, 0, 0]), [a, b] = this.len["arm" + s];
      this.reach(s, add(addScaled(S, r, sg * 0.12), [0, -(a + b) * 0.97, 0]), addScaled(addScaled(S, f, -0.3), r, sg * 0.3));
    }
  }
  handsOnHead() {
    if (!this.ok || !this.b.head)
      return;
    const H = this.b.head.getPositionWorld([0, 0, 0]), r = right(this.yaw), f = forward(this.yaw);
    for (const [s, sg] of [["L", -1], ["R", 1]])
      this.reach(s, add(addScaled(addScaled(H, r, sg * 0.09), f, -0.06), [0, 0.06, 0]), addScaled(addScaled(H, r, sg * 0.6), f, 0.2));
  }
  // hold a gun whose grip and fore-grip are world points
  holdGun(grip, fore) {
    const r = right(this.yaw), f = forward(this.yaw);
    if (this.b.upR) {
      const S = this.b.upR.getPositionWorld([0, 0, 0]);
      this.reach("R", grip, add(addScaled(addScaled(S, r, 0.35), f, -0.2), [0, -0.5, 0]));
    }
    if (fore && this.b.upL) {
      const S = this.b.upL.getPositionWorld([0, 0, 0]);
      this.reach("L", fore, add(addScaled(S, r, -0.4), [0, -0.5, 0]));
    }
  }
  // fall over backwards over ~0.6 s (t: seconds since death)
  die(t) {
    const a = Math.min(1, t / 0.6) * Math.PI / 2 * 0.98, r = right(this.yaw);
    this.root.setRotationWorld(qmul(qaxis(r, a), qyaw(this.yaw)));
    this.root.setPositionWorld([this.pos[0], this.pos[1] + Math.sin(a) * 0.12, this.pos[2]]);
  }
};
function gunModel(gfx, prefab, spec, parent) {
  const o = gfx.node(parent, "gun"), m = gfx.node(o, "gun-model");
  if (!prefab)
    return o;
  m.setPositionLocal(spec.offset);
  m.setRotationLocal(qyaw(Math.PI));
  m.setScalingLocal([spec.k, spec.k, spec.k]);
  const inst = gfx.engine.scene.instantiate(prefab).root, t = inst.getTransformLocal(new Float32Array(8));
  inst.parent = m;
  inst.setTransformLocal(t);
  return o;
}
var gunPoint = (o, local) => {
  const q = o.getRotationWorld([0, 0, 0, 1]), p = o.getPositionWorld([0, 0, 0]);
  return add(p, qrot(q, local));
};
var gunDir = (o) => qrot(o.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]);

// js/game/world.js
var STEP_UP = 0.72;
var STEP_DOWN = 1.3;
var Heightfield = class {
  // binary: 'HFLD', x0, z0, cell, scale (f32 x4), nx, nz (i32 x2), then int16 heights (scale units, -32768 = no ground)
  constructor(buf) {
    const dv = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer, buf.byteOffset || 0);
    if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== "HFLD")
      throw new Error("not a height field");
    this.x0 = dv.getFloat32(4, true);
    this.z0 = dv.getFloat32(8, true);
    this.cell = dv.getFloat32(12, true);
    this.k = dv.getFloat32(16, true);
    this.nx = dv.getInt32(20, true);
    this.nz = dv.getInt32(24, true);
    this.h = new Int16Array((buf instanceof ArrayBuffer ? buf : buf.buffer).slice((buf.byteOffset || 0) + 28, (buf.byteOffset || 0) + 28 + this.nx * this.nz * 2));
  }
  at(x, z) {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz)
      return -Infinity;
    const v = this.h[j * this.nx + i];
    return v === -32768 ? -Infinity : v * this.k;
  }
};
var World = class {
  constructor({ hf = null, floorY = null } = {}) {
    this.hf = hf;
    this.floorY = floorY;
    this.boxes = [];
  }
  // walk: its top can be stood on; solid: blocks movement; shoot: stops bullets and sight
  addBox(min, max, tag = "wall", { walk = true, solid = true, shoot = true } = {}) {
    const b = { min, max, tag, walk, solid, shoot };
    this.boxes.push(b);
    return b;
  }
  baseGround(x, z) {
    let g = this.hf ? this.hf.at(x, z) : -Infinity;
    if (this.floorY !== null)
      g = Math.max(g, this.floorY);
    return g;
  }
  // ground height under (x, z) for something whose feet are at y (box tops above the knee do not count)
  ground(x, z, y = Infinity) {
    let g = this.baseGround(x, z);
    for (const b of this.boxes)
      if (b.walk && x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] && b.max[1] <= y + STEP_UP && b.max[1] > g)
        g = b.max[1];
    return g;
  }
  blockedAt(x, z, y, r, h) {
    for (const b of this.boxes) {
      if (!b.solid || b.max[1] <= y + STEP_UP || b.min[1] >= y + h)
        continue;
      const cx = clamp2(x, b.min[0], b.max[0]), cz = clamp2(z, b.min[2], b.max[2]);
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r)
        return b;
    }
    return null;
  }
  // try to move feet position p by (dx, dz); slides along walls and edges; returns the new [x, y, z]
  move(p, dx, dz, r = 0.25, h = 1.7) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
    let [x, y, z] = p;
    for (let s = 0; s < steps; s++) {
      for (const [mx, mz] of [[dx / steps, dz / steps], [dx / steps, 0], [0, dz / steps]]) {
        if (!mx && !mz)
          continue;
        const nx = x + mx, nz = z + mz, g = this.ground(nx, nz, y);
        if (g === -Infinity || g - y > STEP_UP || y - g > STEP_DOWN)
          continue;
        const ax = nx + Math.sign(mx) * r * 0.8, az = nz + Math.sign(mz) * r * 0.8, ga = this.ground(ax, az, y);
        if (ga === -Infinity || ga - y > STEP_UP || y - ga > STEP_DOWN)
          continue;
        if (this.blockedAt(nx, nz, g, r, h))
          continue;
        x = nx;
        z = nz;
        y = g;
        break;
      }
    }
    for (let k = 0; k < 3; k++) {
      const b = this.blockedAt(x, z, y, r, h);
      if (!b)
        break;
      const cx = clamp2(x, b.min[0], b.max[0]), cz = clamp2(z, b.min[2], b.max[2]);
      let ox = x - cx, oz = z - cz, d = Math.hypot(ox, oz);
      if (d < 1e-5) {
        const opts = [[b.min[0] - x, 0], [b.max[0] - x, 0], [0, b.min[2] - z], [0, b.max[2] - z]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
        x += opts[0][0] + Math.sign(opts[0][0]) * r;
        z += opts[0][1] + Math.sign(opts[0][1]) * r;
      } else {
        x = cx + ox / d * r * 1.01;
        z = cz + oz / d * r * 1.01;
      }
    }
    return [x, this.ground(x, z, y), z];
  }
  // ray from o along unit d up to maxT: nearest hit {t, tag, box} or null
  ray(o, d, maxT = 120) {
    let best = maxT, hit = null;
    for (const b of this.boxes) {
      if (!b.shoot)
        continue;
      let t0 = 0, t1 = best, ok = true;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) {
          if (o[a] < b.min[a] || o[a] > b.max[a]) {
            ok = false;
            break;
          }
          continue;
        }
        let ta = (b.min[a] - o[a]) / d[a], tb = (b.max[a] - o[a]) / d[a];
        if (ta > tb)
          [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) {
          ok = false;
          break;
        }
      }
      if (ok && t0 < best) {
        best = t0;
        hit = { t: t0, tag: b.tag, box: b };
      }
    }
    const tg = this.rayGround(o, d, best);
    if (tg !== null && tg < best)
      hit = { t: tg, tag: "ground", box: null };
    return hit;
  }
  rayGround(o, d, maxT) {
    const st = this.hf ? 0.3 : 0;
    let prev = 0;
    if (!this.hf) {
      if (this.floorY === null || d[1] >= 0)
        return null;
      const t = (this.floorY - o[1]) / d[1];
      return t >= 0 && t < maxT ? t : null;
    }
    for (let t = st; t < maxT; t += st) {
      const y = o[1] + d[1] * t, g = this.baseGround(o[0] + d[0] * t, o[2] + d[2] * t);
      if (y < g - 0.02) {
        let a = prev, b = t;
        for (let k = 0; k < 6; k++) {
          const m = (a + b) / 2;
          if (o[1] + d[1] * m < this.baseGround(o[0] + d[0] * m, o[2] + d[2] * m) - 0.02)
            b = m;
          else
            a = m;
        }
        return b;
      }
      prev = t;
    }
    return null;
  }
  los(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]);
    if (l < 1e-6)
      return true;
    d[0] /= l;
    d[1] /= l;
    d[2] /= l;
    const h = this.ray(a, d, l - 0.05);
    return !h;
  }
};

// js/game/mission.js
var EYE = 1.6;
var TURN = 3.2;
var WALK = 1.5;
var RUN = 3.2;
var PHASE = { PLAY: "play", EXTRACT: "extract", WON: "won", LOST: "lost" };
var Enemy = class {
  constructor(id, d) {
    this.id = id;
    this.pos = d.pos.slice();
    this.yaw = d.yaw || 0;
    this.hp = 100;
    this.state = "idle";
    this.model = d.model || "thug";
    this.patrol = d.patrol || null;
    this.pi = 0;
    this.wait = 0;
    this.target = null;
    this.react = 0;
    this.cool = 0;
    this.burst = 0;
    this.lastSeen = null;
    this.alertT = 0;
    this.deadT = 0;
    this.moving = false;
    this.walkPhase = 0;
    this.accuracy = d.accuracy || 0.4;
    this.hearing = d.hearing || 28;
  }
  get alive() {
    return this.state !== "dead";
  }
  eye() {
    return [this.pos[0], this.pos[1] + EYE, this.pos[2]];
  }
};
var Mission = class {
  // def: { time, start, enemies[], charges[], hostages[], lz }
  constructor(def, world, seed = 7) {
    this.def = def;
    this.world = world;
    this.r = rng(seed);
    this.time = def.time;
    this.phase = PHASE.PLAY;
    this.reason = "";
    this.enemies = def.enemies.map((e, i) => new Enemy(i, e));
    this.charges = def.charges.map((c, i) => ({ id: i, pos: c.pos.slice(), yaw: c.yaw || 0, armed: true, prog: 0, by: null }));
    this.hostages = def.hostages.map((h, i) => ({ id: i, pos: h.pos.slice(), yaw: h.yaw || 0, freed: false, dead: false, prog: 0, by: null, safe: false, wp: 0 }));
    this.events = [];
    this.noise = [];
    this.kills = 0;
    this.shotsHit = 0;
    this.extractT = 0;
  }
  // players: [{ id, head:[x,y,z], feet:[x,y,z], alive }]
  update(dt, players) {
    this.events.length = 0;
    if (this.phase === PHASE.WON || this.phase === PHASE.LOST)
      return this.events;
    this.time -= dt;
    if (this.time <= 0 && this.charges.some((c) => c.armed))
      return this.end(false, "THE DAM WAS DESTROYED");
    const living = players.filter((p) => p.alive);
    if (players.length && !living.length)
      return this.end(false, "TEAM DOWN");
    for (const e of this.enemies)
      this.think(e, dt, living);
    for (const h of this.hostages) {
      if (!h.freed || h.safe || h.dead)
        continue;
      const path = this.def.exitPath || [], goal = h.wp < path.length ? path[h.wp] : this.def.lz;
      const to = sub(goal, h.pos);
      to[1] = 0;
      const d = Math.hypot(to[0], to[2]);
      if (h.wp < path.length && d < 0.5) {
        h.wp++;
        continue;
      }
      if (h.wp >= path.length && d < 1.5) {
        h.safe = true;
        continue;
      }
      const st = Math.min(d, RUN * 0.8 * dt);
      h.pos = this.world.move(h.pos, to[0] / d * st, to[2] / d * st, 0.25, 1.7);
      h.yaw = yawOf(norm(to));
    }
    for (const o of [...this.charges, ...this.hostages]) {
      o.idle = (o.idle || 0) + dt;
      if (o.idle > 0.35 && !o.freed && o.armed !== false)
        o.prog = Math.max(0, o.prog - dt * 0.5);
    }
    this.noise.length = 0;
    const objectives = this.charges.every((c) => !c.armed) && this.hostages.every((h) => h.freed || h.dead);
    if (this.phase === PHASE.PLAY && objectives) {
      this.phase = PHASE.EXTRACT;
      this.events.push({ t: "say", msg: "CHOPPER INBOUND - GET TO THE LZ" });
    }
    if (this.phase === PHASE.EXTRACT) {
      this.extractT += dt;
      const atLz = living.length && living.every((p) => distXZ(p.feet, this.def.lz) < 6);
      if (atLz && this.extractT > 8)
        return this.end(true, this.hostages.some((h) => h.dead) ? "DAM SAVED - HOSTAGE LOST" : "DAM SAVED");
    }
    return this.events;
  }
  end(won, why) {
    this.phase = won ? PHASE.WON : PHASE.LOST;
    this.reason = why;
    this.events.push({ t: won ? "won" : "lost", msg: why });
    return this.events;
  }
  think(e, dt, players) {
    if (e.state === "dead") {
      e.deadT += dt;
      return;
    }
    e.cool = Math.max(0, e.cool - dt);
    let best = null, bd = 1e9;
    const eye = e.eye(), fwd = forward(e.yaw);
    for (const p of players) {
      const d = dist(eye, p.head);
      if (d > 60)
        continue;
      const dir = norm(sub(p.head, eye)), facing = dir[0] * fwd[0] + dir[2] * fwd[2];
      const inView = facing > (e.state === "alert" ? -0.2 : 0.4) && (e.state === "alert" || d < 40) || d < 2.5;
      if (!inView || !this.world.los(eye, p.head))
        continue;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (!best && e.state !== "alert") {
      for (const n of this.noise)
        if (dist(n.pos, e.pos) < e.hearing) {
          e.state = "alert";
          e.lastSeen = n.pos.slice();
          e.react = 0.4 + this.r() * 0.4;
          break;
        }
    }
    if (best && e.state !== "alert") {
      e.aware = (e.aware || 0) + dt * clamp2(14 / bd, 0.5, 4);
      if (e.aware >= 1) {
        e.state = "alert";
        e.react = 0.35 + this.r() * 0.4;
        this.events.push({ t: "shout", e: e.id });
      } else
        best = null;
    } else if (!best && e.state !== "alert")
      e.aware = Math.max(0, (e.aware || 0) - dt * 0.3);
    if (best) {
      e.target = best.id;
      e.lastSeen = best.head.slice();
      e.alertT += dt;
    }
    e.moving = false;
    if (e.state === "alert" && e.lastSeen) {
      const want = yawOf(norm(sub(e.lastSeen, e.pos)));
      const dy = wrapAngle(want - e.yaw);
      e.yaw += clamp2(dy, -TURN * dt, TURN * dt);
      e.react -= dt;
      if (best && e.react <= 0 && Math.abs(dy) < 0.35 && e.cool <= 0)
        this.shoot(e, best, bd);
      if (!best && distXZ(e.pos, e.lastSeen) > 2.5 && e.patrol)
        this.walk(e, e.lastSeen, dt, RUN * 0.6);
    } else if (e.patrol) {
      if (e.wait > 0)
        e.wait -= dt;
      else {
        const wp = e.patrol[e.pi];
        if (distXZ(e.pos, wp) < 0.4) {
          e.pi = (e.pi + 1) % e.patrol.length;
          e.wait = 1.5 + this.r() * 2;
        } else
          this.walk(e, wp, dt, WALK);
      }
    }
    if (e.moving)
      e.walkPhase += dt * 7;
  }
  walk(e, to, dt, speed) {
    const d = sub(to, e.pos);
    d[1] = 0;
    const l = Math.hypot(d[0], d[2]);
    if (l < 0.05)
      return;
    const want = yawOf([d[0] / l, 0, d[2] / l]);
    e.yaw += clamp2(wrapAngle(want - e.yaw), -TURN * dt, TURN * dt);
    const st = Math.min(l, speed * dt), np = this.world.move(e.pos, d[0] / l * st, d[2] / l * st, 0.3, 1.8);
    e.moving = Math.abs(np[0] - e.pos[0]) + Math.abs(np[2] - e.pos[2]) > 1e-4;
    e.pos = np;
  }
  shoot(e, p, d) {
    e.burst++;
    e.cool = e.burst % 3 === 0 ? 0.9 + this.r() * 0.9 : 0.13;
    const settle = clamp2(e.alertT / 2.5, 0.35, 1), chance = e.accuracy * settle * clamp2(1.15 - d / 45, 0.15, 1);
    const hit = this.r() < chance;
    const o = e.eye();
    o[1] -= 0.25;
    const aim2 = p.head.slice();
    aim2[1] -= 0.35;
    if (!hit) {
      aim2[0] += (this.r() - 0.5) * 1.6;
      aim2[1] += (this.r() - 0.3) * 1.2;
      aim2[2] += (this.r() - 0.5) * 1.6;
    }
    this.events.push({ t: "eshot", e: e.id, o, to: aim2, hit: hit ? p.id : null, dmg: hit ? 6 + Math.floor(this.r() * 5) : 0 });
  }
  // a player's shot hit enemy id in part ('head' | 'body' | 'limb')
  hitEnemy(id, part, dmg, by) {
    const e = this.enemies[id];
    if (!e || !e.alive)
      return false;
    e.hp -= dmg;
    e.state = e.state === "dead" ? "dead" : "alert";
    e.react = Math.min(e.react, 0.25);
    if (e.hp <= 0) {
      e.state = "dead";
      e.deadT = 0;
      this.kills++;
      this.events.push({ t: "kill", e: id, by });
    }
    return true;
  }
  hitHostage(id, by) {
    const h = this.hostages[id];
    if (!h || h.dead)
      return;
    h.dead = true;
    this.events.push({ t: "say", msg: "HOSTAGE DOWN!" });
  }
  // a gunshot others can hear (alerts terrorists in range)
  heard(pos) {
    this.noise.push({ pos: pos.slice() });
  }
  // a player keeps working on an objective this frame: kind 'disarm' | 'free'
  work(kind, id, by, dt) {
    if (kind === "disarm") {
      const c = this.charges[id];
      if (!c || !c.armed)
        return null;
      c.by = by;
      c.idle = 0;
      c.prog += dt / 3;
      if (c.prog >= 1) {
        c.armed = false;
        c.prog = 1;
        this.events.push({ t: "disarmed", id, by });
        this.events.push({ t: "say", msg: `CHARGE ${id + 1} DISARMED` });
      }
      return c.prog;
    }
    const h = this.hostages[id];
    if (!h || h.freed || h.dead)
      return null;
    h.by = by;
    h.idle = 0;
    h.prog += dt / 1.5;
    if (h.prog >= 1) {
      h.freed = true;
      this.events.push({ t: "freed", id, by });
      this.events.push({ t: "say", msg: "HOSTAGE FREED - HEADING FOR THE LZ" });
    }
    return h.prog;
  }
  // compact state for clients (10 Hz)
  snapshot() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      ph: this.phase,
      tm: r2(this.time),
      rs: this.reason,
      x: r2(this.extractT),
      en: this.enemies.map((e) => [r2(e.pos[0]), r2(e.pos[1]), r2(e.pos[2]), r2(e.yaw), e.state === "dead" ? 2 : e.state === "alert" ? 1 : 0, e.moving ? 1 : 0, Math.max(0, e.hp)]),
      ch: this.charges.map((c) => [c.armed ? 1 : 0, r2(c.prog)]),
      hs: this.hostages.map((h) => [r2(h.pos[0]), r2(h.pos[1]), r2(h.pos[2]), r2(h.yaw), h.dead ? 2 : h.safe ? 3 : h.freed ? 1 : 0, r2(h.prog)])
    };
  }
  applySnapshot(s) {
    this.phase = s.ph;
    this.time = s.tm;
    this.reason = s.rs;
    this.extractT = s.x;
    s.en.forEach((a, i) => {
      const e = this.enemies[i];
      if (!e)
        return;
      const wasDead = e.state === "dead";
      e.pos = [a[0], a[1], a[2]];
      e.yaw = a[3];
      e.state = a[4] === 2 ? "dead" : a[4] === 1 ? "alert" : "idle";
      e.moving = !!a[5];
      e.hp = a[6];
      if (e.state === "dead" && !wasDead)
        e.deadT = 0;
    });
    s.ch.forEach((a, i) => {
      const c = this.charges[i];
      if (c) {
        c.armed = !!a[0];
        c.prog = a[1];
      }
    });
    s.hs.forEach((a, i) => {
      const h = this.hostages[i];
      if (!h)
        return;
      h.pos = [a[0], a[1], a[2]];
      h.yaw = a[3];
      h.dead = a[4] === 2;
      h.safe = a[4] === 3;
      h.freed = a[4] >= 1 && a[4] !== 2;
      h.prog = a[5];
    });
  }
  tickClient(dt) {
    for (const e of this.enemies) {
      if (e.state === "dead")
        e.deadT += dt;
      if (e.moving)
        e.walkPhase += dt * 7;
    }
  }
};
var Drill = class {
  constructor(targets, seed = 3) {
    this.targets = targets;
    this.r = rng(seed);
    this.state = "idle";
    this.t = 0;
    this.hits = 0;
    this.shots = 0;
    this.best = null;
    this.order = [];
    this.cur = -1;
    this.gap = 0;
  }
  start() {
    this.state = "run";
    this.t = 0;
    this.hits = 0;
    this.shots = 0;
    this.order = Array.from({ length: 10 }, () => Math.floor(this.r() * this.targets.length));
    this.cur = -1;
    this.gap = 1.2;
    for (const t of this.targets)
      t.up = false;
  }
  update(dt) {
    if (this.state !== "run")
      return;
    this.t += dt;
    if (this.cur < 0 || !this.targets[this.order[this.cur]].up) {
      this.gap -= dt;
      if (this.gap > 0)
        return;
      this.cur++;
      if (this.cur >= this.order.length) {
        this.state = "done";
        if (this.best === null || this.score() > this.best)
          this.best = this.score();
        return;
      }
      this.targets[this.order[this.cur]].up = true;
      this.targets[this.order[this.cur]].upT = 0;
      this.gap = 0.4 + this.r() * 0.8;
    }
  }
  hit(i) {
    const t = this.targets[i];
    if (!t || !t.up)
      return false;
    t.up = false;
    this.hits++;
    return true;
  }
  score() {
    return Math.max(0, Math.round(this.hits * 100 - this.t * 4 - (this.shots - this.hits) * 10));
  }
};

// js/game/weapons.js
var WEAPONS = {
  rifle: { name: "M4 CARBINE", magSize: 30, mags: 5, rpm: 705, auto: true, dmg: 34, headMul: 3, spread: 35e-4, recoil: 1, range: 150, sound: ["rifle_1", "rifle_2"], magIn: "magin", magOut: "magout_1", rack: "rack" },
  pistol: { name: "SIDEARM", magSize: 17, mags: 3, rpm: 600, auto: false, dmg: 25, headMul: 4, spread: 6e-3, recoil: 1.6, range: 60, sound: ["pistol_1", "pistol_2"], magIn: "pistol_magin_1", magOut: "pistol_magout_1", rack: "pistol_rack" }
};
var Gun = class {
  constructor(id) {
    this.id = id;
    this.def = WEAPONS[id];
    this.reset();
  }
  reset() {
    this.mag = this.def.magSize;
    this.chamber = true;
    this.locked = false;
    this.mode = this.mode || "semi";
    this.reserve = this.def.mags;
    this.cool = 0;
    this.held = false;
    this.click = false;
  }
  get hasMag() {
    return this.mag !== null;
  }
  get chambered() {
    return this.chamber;
  }
  get rounds() {
    return (this.mag || 0) + (this.chamber ? 1 : 0);
  }
  get auto() {
    return this.def.auto && this.mode === "auto";
  }
  // every frame with the trigger state; returns how many shots go off this frame. Empty: one dry click per pull.
  trigger(down, dt) {
    this.cool = Math.max(0, this.cool - dt);
    let shots = 0;
    const edge = down && !this.held;
    this.held = down;
    this.click = false;
    if (!down || !edge && !this.auto)
      return 0;
    if (!this.chamber) {
      this.click = edge;
      return 0;
    }
    while (this.cool <= 0 && this.chamber) {
      shots++;
      this.chamber = false;
      this.cool += 60 / this.def.rpm;
      if (this.mag > 0) {
        this.mag--;
        this.chamber = true;
      } else if (this.mag === 0)
        this.locked = true;
      if (!this.auto)
        break;
    }
    return shots;
  }
  // the magazine drops out with whatever is left in it (gone: you only carry full ones)
  ejectMag() {
    if (this.mag === null)
      return false;
    this.mag = null;
    return true;
  }
  // a full magazine from the vest goes in; the chamber is untouched (bolt release or rack to load it)
  insertMag() {
    if (this.mag !== null || this.reserve <= 0)
      return false;
    this.reserve--;
    this.mag = this.def.magSize;
    return true;
  }
  takeMag() {
    if (this.reserve <= 0)
      return false;
    this.reserve--;
    return true;
  }
  // a magazine in the support hand
  putBackMag() {
    this.reserve++;
  }
  seatMag() {
    if (this.mag !== null)
      return false;
    this.mag = this.def.magSize;
    return true;
  }
  // the magazine already in the hand goes in
  // bolt / slide release (B / Y on the gun hand): only does anything with the bolt locked back
  release() {
    if (!this.locked)
      return null;
    this.locked = false;
    if (this.mag > 0) {
      this.mag--;
      this.chamber = true;
      return "chamber";
    }
    return "empty";
  }
  // pull the charging handle / slide fully back and let go: a live round in the chamber flies out
  rack() {
    const live = this.chamber;
    this.chamber = false;
    this.locked = false;
    if (this.mag > 0) {
      this.mag--;
      this.chamber = true;
      return live ? "ejected-live" : "chamber";
    }
    if (this.mag === 0)
      this.locked = true;
    return live ? "ejected-live" : "empty";
  }
  toggleMode() {
    if (this.def.auto)
      this.mode = this.mode === "auto" ? "semi" : "auto";
    return this.mode;
  }
  // desktop R: the whole reload in one go
  quickReload() {
    this.ejectMag();
    if (!this.insertMag())
      return false;
    if (!this.chamber) {
      if (this.locked)
        this.release();
      else
        this.rack();
    }
    return true;
  }
};

// js/game/hits.js
function raySphere(o, d, c, r) {
  const m = sub(o, c), b = dot(m, d), cc = dot(m, m) - r * r;
  if (cc > 0 && b > 0)
    return null;
  const disc = b * b - cc;
  if (disc < 0)
    return null;
  const t = -b - Math.sqrt(disc);
  return t < 0 ? 0 : t;
}
function rayCapsule(o, d, a, b, r) {
  const ba = sub(b, a), oa = sub(o, a), baba = dot(ba, ba), bard = dot(ba, d), baoa = dot(ba, oa), rdoa = dot(d, oa), oaoa = dot(oa, oa);
  const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba, h = B * B - A * C;
  if (h >= 0 && A > 1e-9) {
    const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard;
    if (y > 0 && y < baba && t >= 0)
      return t;
  }
  const t1 = raySphere(o, d, a, r), t2 = raySphere(o, d, b, r);
  return t1 === null ? t2 : t2 === null ? t1 : Math.min(t1, t2);
}
function hitPerson(o, d, pos, yaw, pose = "stand", maxT = 200) {
  const f = forward(yaw), up = (y, fw = 0) => addScaled([pos[0], pos[1] + y, pos[2]], f, fw);
  const parts = pose === "kneel" ? [["head", "sphere", up(1.12, 0.02), 0.13], ["body", "cap", up(0.55), up(0.95), 0.22], ["limb", "cap", up(0.1, -0.25), up(0.45, 0.05), 0.15]] : [["head", "sphere", up(1.64, 0.03), 0.125], ["body", "cap", up(1), up(1.42), 0.22], ["limb", "cap", up(0.12), up(0.92), 0.17]];
  let best = null;
  for (const p of parts) {
    const t = p[1] === "sphere" ? raySphere(o, d, p[2], p[3]) : rayCapsule(o, d, p[2], p[3], p[4]);
    if (t !== null && t <= maxT && (!best || t < best.t))
      best = { part: p[0], t };
  }
  return best;
}

// js/game/net.js
var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var newCode = (r = Math.random) => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(r() * CODE_CHARS.length)]).join("");
var Net = class {
  constructor() {
    this.ws = null;
    this.id = null;
    this.host = null;
    this.code = null;
    this.peers = /* @__PURE__ */ new Map();
    this.handlers = {};
    this.status = "offline";
  }
  get online() {
    return this.status === "online";
  }
  get isHost() {
    return !this.online || this.host === this.id;
  }
  on(t, fn) {
    this.handlers[t] = fn;
    return this;
  }
  connect(code, name = "HERO") {
    this.close();
    this.code = code;
    this.status = "connecting";
    const base = typeof location !== "undefined" ? location : { protocol: "https:", host: "localhost" };
    const ws = this.ws = new WebSocket(`${base.protocol === "http:" ? "ws" : "wss"}://${base.host}/ws/${code}`);
    ws.onopen = () => {
      this.send({ t: "hello", name });
    };
    ws.onmessage = (ev) => {
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      this.receive(m);
    };
    ws.onclose = (ev) => {
      if (this.ws !== ws)
        return;
      this.status = ev.code === 409 || ev.reason === "room full" ? "full" : "offline";
      this.peers.clear();
      this.emit("status", this.status);
    };
    ws.onerror = () => {
    };
  }
  receive(m) {
    if (m.t === "welcome") {
      this.id = m.id;
      this.host = m.host || m.id;
      this.status = "online";
      for (const p of m.players || [])
        if (p.id !== m.id)
          this.peers.set(p.id, { id: p.id, name: p.name });
      this.emit("status", "online");
    } else if (m.t === "join") {
      this.peers.set(m.id, { id: m.id, name: "HERO" });
      this.host = m.host;
      this.emit("join", m);
    } else if (m.t === "leave") {
      this.peers.delete(m.id);
      this.host = m.host;
      this.emit("leave", m);
    } else if (m.t === "roster") {
      this.host = m.host;
      for (const p of m.players)
        if (p.id !== this.id)
          this.peers.set(p.id, { ...this.peers.get(p.id) || {}, id: p.id, name: p.name });
      this.emit("roster", m);
    }
    this.emit(m.t, m, true);
  }
  emit(t, m, fromServer = false) {
    const h = this.handlers[t];
    if (h)
      h(m, fromServer);
  }
  send(m) {
    if (this.ws && this.ws.readyState === 1)
      this.ws.send(JSON.stringify(m));
  }
  close() {
    if (this.ws) {
      const w = this.ws;
      this.ws = null;
      try {
        w.close();
      } catch (e) {
      }
    }
    this.status = "offline";
    this.peers.clear();
    this.id = null;
    this.host = null;
  }
};

// js/game/levels/dojo.js
var DOJO = {
  id: "dojo",
  size: { x0: -8, x1: 8, z0: -26, z1: 6, h: 5 },
  start: [[0, 0, 2.5], [-1.2, 0, 3.2], [1.2, 0, 3.2]],
  startYaw: 0,
  menu: { pos: [-7.7, 1.75, 0.2], yaw: -Math.PI / 2, w: 3.2, h: 2 },
  // faces +X (into the room)
  hero: { pos: [5.2, 0, -0.5], yaw: Math.PI / 2 + 0.5 },
  firingLine: -6.2,
  // pop-up targets [x, z]; the moving target runs along z = -15 between x0 and x1
  targets: [[-5, -11], [-2.2, -13], [0.6, -10.5], [3.4, -12.5], [-3.6, -18], [1.8, -19], [5, -17.5], [-0.8, -23]],
  mover: { z: -15.5, x0: -5.5, x1: 5.5, speed: 2.2 },
  sky: [0.02, 0.03, 0.02, 1],
  lights: [-4.5, 4.5].flatMap((x) => [2, -6, -14, -21].map((z) => [x, 3.6, z]))
  // indoor: the roof blocks the sun. 8 lamps: Wonderland
  // draws about 11 lights at once, and the lamps, the sun and the weapon light must all fit
};
function buildDojo(world) {
  const S = DOJO.size, G = { tatami: new Geo(), wood: new Geo(), dark: new Geo(), shoji: new Geo(), red: new Geo(), sand: new Geo(), stone: new Geo() };
  G.tatami.box([S.x0, -0.1, DOJO.firingLine + 0.6], [S.x1, 0, S.z1], 2, ["bottom"]);
  G.wood.box([S.x0, -0.1, S.z0], [S.x1, 0, DOJO.firingLine + 0.6], 2.4, ["bottom"]);
  G.sand.box([S.x0, 0, S.z0], [S.x1, 1.2, S.z0 + 1.2], 2);
  for (const [x0, z0, x1, z1] of [[S.x0 - 0.2, S.z0, S.x0, S.z1], [S.x1, S.z0, S.x1 + 0.2, S.z1], [S.x0, S.z0 - 0.2, S.x1, S.z0], [S.x0, S.z1, S.x1, S.z1 + 0.2]]) {
    G.shoji.box([x0, 0, z0], [x1, S.h, z1], 1.8);
    world.addBox([x0, 0, z0], [x1, S.h, z1], "wall");
  }
  for (let z = S.z0; z <= S.z1; z += 2)
    for (const x of [S.x0 + 0.05, S.x1 - 0.05])
      G.dark.box([x - 0.12, 0, z - 0.12], [x + 0.12, S.h, z + 0.12], 1);
  for (let x = S.x0; x <= S.x1; x += 2)
    for (const z of [S.z0 + 0.05, S.z1 - 0.05])
      G.dark.box([x - 0.12, 0, z - 0.12], [x + 0.12, S.h, z + 0.12], 1);
  for (const y of [0.9, 2.6]) {
    G.dark.box([S.x0, y, S.z0], [S.x0 + 0.08, y + 0.08, S.z1], 1).box([S.x1 - 0.08, y, S.z0], [S.x1, y + 0.08, S.z1], 1);
  }
  for (let z = S.z0; z <= S.z1; z += 3)
    G.dark.box([S.x0, S.h - 0.35, z - 0.15], [S.x1, S.h - 0.05, z + 0.15], 1);
  G.wood.box([S.x0 - 0.2, S.h, S.z0 - 0.2], [S.x1 + 0.2, S.h + 0.1, S.z1 + 0.2], 3);
  const fl = DOJO.firingLine;
  G.wood.box([S.x0, 0, fl - 0.3], [S.x1, 0.95, fl + 0.3], 1.2);
  world.addBox([S.x0, 0, fl - 0.3], [S.x1, 0.95, fl + 0.3], "wood", { walk: false });
  for (let x = S.x0 + 4; x < S.x1; x += 4)
    G.dark.box([x - 0.05, 0.95, fl - 0.3], [x + 0.05, 2.2, fl - 0.2], 1);
  for (const x of [-4.5, 4.5])
    G.red.box([x - 0.6, 1.2, S.z1 - 0.12], [x + 0.6, 4.2, S.z1 - 0.08], 1);
  const hp = DOJO.hero.pos;
  G.stone.cyl([hp[0], 0, hp[2]], 0.75, 0.25, 24);
  world.addBox([hp[0] - 0.7, 0, hp[2] - 0.7], [hp[0] + 0.7, 0.25, hp[2] + 0.7], "stone");
  const m = DOJO.menu;
  G.dark.box([S.x0, m.pos[1] - m.h / 2 - 0.12, m.pos[2] - m.w / 2 - 0.12], [S.x0 + 0.12, m.pos[1] + m.h / 2 + 0.12, m.pos[2] + m.w / 2 + 0.12], 1);
  G.dark.box([S.x0, 0, m.pos[2] - 0.6], [S.x0 + 0.5, 0.8, m.pos[2] + 0.6], 1);
  for (const [x, z] of [[-5.5, 3.5], [-5.5, -2]]) {
    G.wood.cyl([x, 0, z], 0.16, 1.7, 10);
    G.dark.box([x - 0.45, 1.2, z - 0.05], [x + 0.45, 1.28, z + 0.05], 1);
    world.addBox([x - 0.18, 0, z - 0.18], [x + 0.18, 1.7, z + 0.18], "wood");
  }
  return { geo: G, start: DOJO.start, startYaw: DOJO.startYaw };
}

// js/game/levels/dam.js
var DAM = {
  id: "dam",
  title: "MISSION 01: THE DAM",
  time: 600,
  terrain: "assets/dam.glb",
  height: "assets/dam_height.bin",
  rails: "assets/dam_rails.json",
  sky: [0.55, 0.68, 0.82, 1],
  sun: { dir: [0.5, -0.75, 0.35], color: [1, 0.95, 0.85], intensity: 2.2 },
  // from behind the start, shining east along the walkway
  start: [[-79.5, 0, 0], [-79.5, 0, 1], [-79.5, 0, -0.9]],
  startYaw: -Math.PI / 2,
  // facing east along the walkway
  lz: [43, 0, 3],
  exitPath: [[58.5, 0, 3.6], [56.6, 0, 4.6], [56.6, 0, 6.4], [53, 0, 6.4], [48, 0, 6.3], [46, 0, 4.4]],
  // how freed hostages leave the house
  house: { x0: 54.6, x1: 63.5, z0: -0.5, z1: 5.4, door: [56, 57.2] },
  // control house behind the bank wall; door in its +Z wall (x range), reached round the wall's end at z ~ 6
  charges: [
    { pos: [-52, 0, -1.3], yaw: 0, up: 0.95 },
    // on the inside of the north parapet (heights from the walkway centre)
    { pos: [-8, 0, 1.6], yaw: Math.PI, up: 0.95 },
    // south parapet
    { pos: [24.5, 0, -1.45], yaw: 0, up: 1.25 }
    // gatehouse wall
  ],
  hostages: [{ pos: [61.2, 0, 1], yaw: Math.PI / 2 }, { pos: [61.2, 0, 3.4], yaw: Math.PI / 2 }],
  // walkway guards mostly look out along the walkway or over the water; yaw -PI/2 faces east (away from the start)
  enemies: [
    { pos: [-66, 0, 1.1], yaw: -Math.PI / 2, model: "thug" },
    { pos: [-56, 0, -0.8], yaw: 0.2, model: "gunman" },
    { pos: [-44, 0, 0.3], yaw: Math.PI / 2, model: "thug", patrol: [[-44, 0, 0.3], [-31, 0, 0.3]] },
    { pos: [-24, 0, 1], yaw: Math.PI, model: "gunman" },
    { pos: [-14, 0, -0.9], yaw: Math.PI / 2, model: "thug" },
    { pos: [0, 0, 0.3], yaw: Math.PI / 2, model: "gunman", patrol: [[0, 0, 0.3], [13, 0, 0.3]] },
    { pos: [19, 0, 1], yaw: Math.PI / 2, model: "thug", accuracy: 0.5 },
    { pos: [33, 0, 0.9], yaw: Math.PI / 2, model: "gunman" },
    { pos: [46, 0, -2.5], yaw: Math.PI / 2, model: "thug" },
    { pos: [49, 0, 5], yaw: Math.PI / 2, model: "gunman", patrol: [[49, 0, 5], [49, 0, -0.5], [44, 0, 2]] },
    { pos: [58.4, 0, 2.2], yaw: 0, model: "thug", accuracy: 0.5 },
    { pos: [58, 0, 8.6], yaw: Math.PI / 2, model: "gunman", patrol: [[64, 0, 7.6], [50, 0, 7.6]] }
  ],
  // cover on the walkway: [x, z, kind]
  cover: [
    [-64, 1.1, "crate"],
    [-58.5, -0.95, "barrier"],
    [-50, 1.15, "barrier"],
    [-38, -0.9, "crate"],
    [-26, 1.1, "barrier"],
    [-16.5, -0.95, "crate"],
    [-5, 1.15, "crate"],
    [6, -0.95, "barrier"],
    [17, 1.1, "crate"],
    [31, -0.9, "barrier"],
    [40, 2.5, "crate"],
    [44, -2.8, "barrier"],
    [47, 4.2, "crate"]
  ]
};
function groundNear(world, x, z) {
  let g = world.baseGround(x, z);
  for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]])
    if (g === -Infinity)
      g = world.baseGround(x + a, z + b);
  return g === -Infinity ? 9 : g;
}
function buildDam(world, rails = null) {
  const L = DAM, G = { rail: new Geo(), crate: new Geo(), concrete: new Geo(), house: new Geo(), floor: new Geo(), roof: new Geo(), metal: new Geo(), screen: new Geo(), lz: new Geo(), trim: new Geo() };
  const at = (p, up = 0) => [p[0], groundNear(world, p[0], p[2]) + up, p[2]];
  if (rails) {
    const rows = rails.rows, ok = (a, b, c) => Math.abs(a[c]) < 3 && Math.abs(b[c]) < 3 && Math.abs(a[c] - b[c]) < 0.3;
    for (const [c, off] of [[2, -0.04], [3, 0.04]]) {
      for (let k = 0; k + 1 < rows.length; k++) {
        const a = rows[k], b = rows[k + 1];
        if (!ok(a, b, c))
          continue;
        if (world.baseGround(a[0], a[c] + off * 10) - a[1] > 2)
          continue;
        const za = a[c] + off, zb = b[c] + off;
        for (const h of [0.55, 1.05])
          G.rail.quad([a[0], a[1] + h - 0.03, za], [b[0], b[1] + h - 0.03, zb], [b[0], b[1] + h + 0.03, zb], [a[0], a[1] + h + 0.03, za], 1).quad([b[0], b[1] + h - 0.03, zb], [a[0], a[1] + h - 0.03, za], [a[0], a[1] + h + 0.03, za], [b[0], b[1] + h + 0.03, zb], 1).quad([a[0], a[1] + h + 0.03, za - 0.03], [a[0], a[1] + h + 0.03, za + 0.03], [b[0], b[1] + h + 0.03, zb + 0.03], [b[0], b[1] + h + 0.03, zb - 0.03], 1);
        if (k % 3 === 0)
          G.rail.box([a[0] - 0.035, a[1] - 0.05, za - 0.035], [a[0] + 0.035, a[1] + 1.08, za + 0.035], 1);
      }
    }
  }
  for (const [x, z, kind] of L.cover) {
    const g = groundNear(world, x, z);
    if (kind === "crate") {
      G.crate.box([x - 0.55, g, z - 0.45], [x + 0.55, g + 1.05, z + 0.45], 1.1);
      world.addBox([x - 0.55, g - 0.5, z - 0.45], [x + 0.55, g + 1.05, z + 0.45], "crate");
    } else {
      G.concrete.box([x - 1, g, z - 0.3], [x + 1, g + 0.3, z + 0.3], 1.5).box([x - 1, g + 0.3, z - 0.12], [x + 1, g + 0.85, z + 0.12], 1.5);
      world.addBox([x - 1, g - 0.5, z - 0.3], [x + 1, g + 0.85, z + 0.3], "concrete");
    }
  }
  const H = L.house, T = 0.2, wallH = 3, samples = [];
  for (let x = H.x0; x <= H.x1; x += 0.5)
    for (let z = H.z0; z <= H.z1; z += 0.5)
      samples.push(groundNear(world, x, z));
  samples.sort((a, b) => a - b);
  const low = samples[0], fy = samples[Math.floor(samples.length * 0.9)] + 0.05, top = fy + wallH;
  G.floor.box([H.x0, low - 0.6, H.z0], [H.x1, fy, H.z1], 2);
  world.addBox([H.x0, low - 0.6, H.z0], [H.x1, fy, H.z1], "floor", { solid: false });
  const wall = (x0, z0, x1, z1, y0 = fy, y1 = top) => {
    G.house.box([x0, y0, z0], [x1, y1, z1], 2);
    world.addBox([x0, y0, z0], [x1, y1, z1], "wall");
  };
  const [dx0, dx1] = H.door;
  wall(H.x0, H.z0, H.x0 + T, H.z1);
  wall(H.x1 - T, H.z0, H.x1, H.z1);
  for (const [za, zb, door] of [[H.z0, H.z0 + T, false], [H.z1 - T, H.z1, true]]) {
    const runs = door ? [[H.x0, dx0], [dx1, H.x1]] : [[H.x0, H.x1]];
    for (const [xa, xb] of runs) {
      wall(xa, za, xb, zb, fy, fy + 1.1);
      wall(xa, za, xb, zb, fy + 2, top);
      for (let x = xa; x <= xb - 0.2; x += 2.2)
        wall(x, za, x + 0.2, zb, fy + 1.1, fy + 2);
      wall(xb - 0.2, za, xb, zb, fy + 1.1, fy + 2);
      G.metal.box([xa, fy + 1.08, za - 0.02], [xb, fy + 1.12, zb + 0.02], 1);
    }
    if (door)
      wall(dx0, za, dx1, zb, fy + 2.15, top);
  }
  G.roof.box([H.x0 - 0.3, top, H.z0 - 0.3], [H.x1 + 0.3, top + 0.25, H.z1 + 0.3], 3);
  world.addBox([H.x0 - 0.3, top, H.z0 - 0.3], [H.x1 + 0.3, top + 0.25, H.z1 + 0.3], "roof", { walk: false });
  G.trim.box([H.x0 - 0.05, top - 0.25, H.z0 - 0.05], [H.x1 + 0.05, top, H.z1 + 0.05], 1, ["top", "bottom"]);
  for (let z = H.z0 + 0.6; z < H.z1 - 1; z += 1.6) {
    G.metal.box([H.x1 - 0.9, fy, z], [H.x1 - T, fy + 0.95, z + 1.4], 1);
    G.screen.box([H.x1 - 0.45, fy + 0.95, z + 0.15], [H.x1 - 0.3, fy + 1.45, z + 1.25], 1);
    world.addBox([H.x1 - 0.9, fy, z], [H.x1 - T, fy + 0.95, z + 1.4], "metal");
  }
  G.floor.box([dx0, low - 0.4, H.z1], [dx1, fy - 0.18, H.z1 + 1], 1);
  world.addBox([dx0, low - 0.4, H.z1], [dx1, fy - 0.18, H.z1 + 1], "floor", { solid: false });
  const lz = at(L.lz, 0.03);
  G.lz.ring(lz, 3.6, 4, 40).box([lz[0] - 0.2, lz[1], lz[2] - 1.4], [lz[0] + 0.2, lz[1] + 0.01, lz[2] + 1.4], 1).box([lz[0] - 1, lz[1], lz[2] - 0.15], [lz[0] + 1, lz[1] + 0.01, lz[2] + 0.15], 1);
  const def = {
    time: L.time,
    lz,
    exitPath: L.exitPath.map((p) => inHouse(L.house, p) ? [p[0], fy, p[2]] : at(p)),
    enemies: L.enemies.map((e) => ({ ...e, pos: inHouse(L.house, e.pos) ? [e.pos[0], fy, e.pos[2]] : at(e.pos), patrol: e.patrol && e.patrol.map((p) => at(p)) })),
    charges: L.charges.map((c) => ({ ...c, pos: [c.pos[0], groundNear(world, c.pos[0], 0.2) + c.up, c.pos[2]] })),
    hostages: L.hostages.map((h) => ({ ...h, pos: [h.pos[0], fy, h.pos[2]] }))
  };
  const start = L.start.map((p) => at(p));
  return { geo: G, def, start, startYaw: L.startYaw, floorY: fy };
}
var inHouse = (h, p) => p[0] > h.x0 && p[0] < h.x1 && p[2] > h.z0 && p[2] < h.z1;

// js/game/game.js
var HERO = { name: "JEAN-CLAUDE DAM", tag: '"THE SPLITS FROM THE SPILLWAY"' };
var SNAP = Math.PI / 6;
var SPEED = 2.6;
var DESK_EYE = 1.7;
var HOLSTER = { rifle: [0, -0.76, -0.2], pistol: [0.24, -0.72, 0.02], pouch: [-0.2, -0.62, -0.16] };
var TORCH_I = 0.4;
var TORCH_UP = 0.55;
var TORCH_RANGE = 30;
var store = { get: (k, d) => {
  try {
    const v = localStorage.getItem("nah_" + k);
    return v === null ? d : JSON.parse(v);
  } catch (e) {
    return d;
  }
}, set: (k, v) => {
  try {
    localStorage.setItem("nah_" + k, JSON.stringify(v));
  } catch (e) {
  }
} };
var Game = class {
  // rig: { player, cam, left, right } objects from the scene (see the .wlp)
  constructor(engine2, rig) {
    this.engine = engine2;
    this.rig = rig;
    this.gfx = new Gfx(engine2);
    this.input = new Input(engine2);
    this.sfx = new Sfx();
    this.net = new Net();
    this.opts = { turn: store.get("turn", "snap"), hand: store.get("hand", "R"), best: store.get("best", null) };
    this.p = { feet: [0, 0, 2.5], yaw: 0, pitch: 0, hp: 100, alive: true, body: [0, 0, 2.5], stepAcc: 0, revive: 0 };
    this.mode = "boot";
    this.level = null;
    this.world = new World({ floorY: 0 });
    this.mission = null;
    this.drill = null;
    this.remotes = /* @__PURE__ */ new Map();
    this.fx = [];
    this.msgs = [];
    this.netT = 0;
    this.snapT = 0;
    this.workAcc = {};
    this.kick = 0;
    this.support = false;
    this.rackG = null;
    this.light = false;
    this.bodyYaw = null;
    this.heldMag = null;
    this.paused = false;
    this.r = rng(Date.now() & 65535);
  }
  async boot() {
    const G = this.gfx;
    this.tex = {};
    for (const k of ["tatami", "wood", "dark", "shoji", "sand", "crate", "concrete", "house", "floor", "target"])
      this.tex[k] = G.canvasTexture(paint(k, 256));
    this.mat = {
      tatami: G.textured(this.tex.tatami, "tatami"),
      wood: G.textured(this.tex.wood, "wood"),
      dark: G.textured(this.tex.dark, "dark"),
      shoji: G.textured(this.tex.shoji, "shoji"),
      sand: G.textured(this.tex.sand, "sand"),
      crate: G.textured(this.tex.crate, "crate"),
      concrete: G.textured(this.tex.concrete, "concrete"),
      house: G.textured(this.tex.house, "house"),
      floor: G.textured(this.tex.floor, "floor"),
      roof: G.color([0.22, 0.2, 0.18, 1]),
      metal: G.color([0.32, 0.34, 0.36, 1], { shine: 0.4 }),
      screen: G.glow([0.1, 0.6, 0.25, 1]),
      lz: G.color([0.95, 0.78, 0.1, 1]),
      rail: G.color([0.2, 0.22, 0.2, 1], { shine: 0.3 }),
      trim: G.color([0.55, 0.12, 0.08, 1]),
      red: G.color([0.62, 0.08, 0.06, 1]),
      stone: G.color([0.35, 0.34, 0.32, 1]),
      target: G.textured(this.tex.target, "target"),
      tracer: G.glow([1, 0.85, 0.4, 1]),
      flash: G.glow([1, 0.75, 0.3, 1]),
      laser: G.glow([0.2, 1, 0.4, 1]),
      dot: G.glow([1, 0.12, 0.06, 1]),
      ledR: G.glow([1, 0.05, 0.05, 1]),
      ledG: G.glow([0.1, 1, 0.3, 1]),
      charge: G.color([0.18, 0.17, 0.15, 1]),
      mag: G.color([0.1, 0.1, 0.1, 1]),
      puff: G.color([0.6, 0.58, 0.55, 1])
    };
    const files = { hero: RIGS.hero.file, thug: RIGS.thug.file, gunman: RIGS.gunman.file, boss: RIGS.boss.file, rifle: RIFLE.file, rifleLo: "assets/models/rifle_lo.glb", pistol: PISTOL.file, heli: "assets/models/heli.glb" };
    this.prefabs = {};
    await Promise.all(Object.entries(files).map(async ([k, f]) => {
      try {
        this.prefabs[k] = await this.engine.loadGLTF(f);
      } catch (e) {
        console.error("model failed", f, e);
      }
    }));
    this.sfx.load(SFX_LIST);
    this.guns = { rifle: new Gun("rifle"), pistol: new Gun("pistol") };
    this.gunId = "rifle";
    this.gunObj = { rifle: gunModel(G, this.prefabs.rifle, RIFLE, null), pistol: gunModel(G, this.prefabs.pistol, PISTOL, null) };
    this.body = this.prefabs.hero ? new Character(G, this.prefabs.hero, "hero") : null;
    if (this.body) {
      this.body.hideHead();
      this.body.stretchArms = true;
    }
    this.magObj = G.draw(null, new Geo().box([-0.017, -0.11, -0.035], [0.017, 0, 0.035], 1), this.mat.mag, "held-mag");
    setActive(this.magObj, false);
    this.laser = G.draw(null, new Geo().box([-3e-3, -3e-3, -1], [3e-3, 3e-3, 0], 1), this.mat.laser, "laser");
    setActive(this.laser, false);
    this.zoneMark = G.draw(null, new Geo().box([-0.012, -0.012, -0.012], [0.012, 0.012, 0.012], 1), this.mat.laser, "zone");
    setActive(this.zoneMark, false);
    this.zoneTag = new TextPanel(G, null, 0.2, 0.04, 256, "zone-tag");
    this.zoneTag.show(false);
    {
      const o = G.node(null, "weapon-light"), c = o.addComponent("light", { lightType: 0 });
      if (c) {
        c.color = [1, 0.95, 0.87];
        c.intensity = 0;
        this.torch = { o, c };
      }
    }
    this.reticle = G.draw(null, new Geo().ring([0, 0, 0], 72e-4, 94e-4, 40).ring([0, 0, 0], 3e-4, 34e-4, 16), this.mat.dot, "red-dot");
    setActive(this.reticle, false);
    this.menu = new MatrixMenu(G, null, DOJO.menu.w, DOJO.menu.h);
    this.wrist = new TextPanel(G, null, 0.16, 0.085, 512, "wrist");
    this.banner = new TextPanel(G, null, 1.3, 0.16, 1024, "banner");
    this.banner.show(false);
    this.label = new TextPanel(G, null, 0.5, 0.12, 512, "label");
    this.label.show(false);
    const tracerGeo = this.gfx.mesh(new Geo().box([-4e-3, -4e-3, -1], [4e-3, 4e-3, 0], 1).finish()), puffGeo = this.gfx.mesh(new Geo().box([-0.04, -0.04, -0.04], [0.04, 0.04, 0.04], 1).finish()), flashGeo = this.gfx.mesh(new Geo().box([-0.035, -0.035, -0.06], [0.035, 0.035, 0.02], 1).finish());
    const pool = (n, mesh, mat) => Array.from({ length: n }, () => {
      const o = this.gfx.node(null, "fx");
      o.addComponent("mesh", { mesh, material: mat });
      setActive(o, false);
      return { o, t: 0 };
    });
    this.pools = { tracer: pool(16, tracerGeo, this.mat.tracer), puff: pool(16, puffGeo, this.mat.puff), flash: pool(8, flashGeo, this.mat.flash) };
    this.engine.onXRSessionStart.add(() => {
      this.sfx.unlock();
      const xr = this.engine.xr;
      let s = null;
      try {
        s = xr.referenceSpaceForType("local-floor");
      } catch (e) {
        s = null;
      }
      if (s) {
        xr.currentReferenceSpace = s;
        this.input.floorOffset = 0;
      } else
        this.input.floorOffset = 1.6;
    });
    if (typeof window !== "undefined")
      window.addEventListener("pointerdown", () => this.sfx.unlock(), { once: false });
    this.netHandlers();
    this.enterDojo();
  }
  // ---------- levels ----------
  clearLevel() {
    for (const r of this.remotes.values())
      this.dropRemoteVisual(r);
    if (this.levelRoot)
      this.levelRoot.destroy();
    this.levelRoot = this.gfx.node(null, "level");
    this.chars = [];
    this.mission = null;
    this.drill = null;
    this.charges = [];
    this.heli = null;
    this.hostageChars = [];
    this.enemyChars = [];
  }
  drawGeo(G, matFor) {
    for (const [k, g] of Object.entries(G))
      if (g.count)
        this.gfx.draw(this.levelRoot, g, matFor(k) || this.mat.concrete, k);
  }
  enterDojo() {
    this.clearLevel();
    this.mode = "dojo";
    this.paused = false;
    this.world = new World({ floorY: 0 });
    const L = buildDojo(this.world);
    this.drawGeo(L.geo, (k) => this.mat[k]);
    this.engine.scene.clearColor = DOJO.sky;
    this.sunShadows(false);
    for (const p of DOJO.lights) {
      const o = this.gfx.node(this.levelRoot, "lamp");
      o.setPositionWorld(p);
      const l = o.addComponent("light", { lightType: 0 });
      if (l) {
        l.intensity = 3.6;
        l.color = [1, 0.9, 0.75];
      }
    }
    const m = DOJO.menu;
    this.menu.show(true);
    this.menu.place(m.pos, Math.PI / 2);
    this.menuMain();
    if (this.prefabs.hero) {
      this.display = new Character(this.gfx, this.prefabs.hero, "hero", this.levelRoot);
      this.display.place([DOJO.hero.pos[0], 0.25, DOJO.hero.pos[2]], DOJO.hero.yaw);
      this.displayGun = gunModel(this.gfx, this.prefabs.rifle, RIFLE, this.levelRoot);
    }
    const plate = new TextPanel(this.gfx, this.levelRoot, 1.4, 0.3, 1024, "nameplate");
    plate.place([DOJO.hero.pos[0], 2.35, DOJO.hero.pos[2]], Math.atan2(-DOJO.hero.pos[0], DOJO.start[0][2] - DOJO.hero.pos[2]));
    plate.set([HERO.name, HERO.tag], { center: true });
    plate.flush();
    const tg = new Geo().box([-0.28, 0, -0.01], [0.28, 0.85, 0.01], 1), post = new Geo().box([-0.02, -0.5, -0.02], [0.02, 0, 0.02], 1);
    const tgMesh = this.gfx.mesh(tg.finish()), postMesh = this.gfx.mesh(post.finish());
    this.targets = [...DOJO.targets, [DOJO.mover.x0, DOJO.mover.z]].map(([x, z], i) => {
      const o = this.gfx.node(this.levelRoot, "target");
      o.setPositionWorld([x, 0.5, z]);
      const board = this.gfx.node(o, "board");
      board.addComponent("mesh", { mesh: tgMesh, material: this.mat.target });
      const p = this.gfx.node(o, "post");
      p.addComponent("mesh", { mesh: postMesh, material: this.mat.dark });
      return { o, board, x, z, up: i === DOJO.targets.length, mover: i === DOJO.targets.length, rise: 1, upT: 0, hits: 0 };
    });
    this.drill = new Drill(this.targets.slice(0, DOJO.targets.length));
    for (const t of this.targets.slice(0, DOJO.targets.length)) {
      t.up = true;
      t.rise = 1;
    }
    this.spawn(DOJO.start, DOJO.startYaw);
    this.tuneMaterials([0, 0, 0, 0]);
    this.refreshLights();
    this.say("WELCOME TO THE DOJO");
  }
  async enterMission(seed = 1) {
    this.mode = "loading";
    this.menu.title = "LOADING...";
    this.menu.setItems([]);
    this.menu.draw();
    this.say("LOADING THE DAM");
    try {
      if (!this.damHF) {
        const r = await fetch(DAM.height);
        this.damHF = new Heightfield(new Uint8Array(await r.arrayBuffer()));
      }
      if (!this.damRails) {
        try {
          const r = await fetch(DAM.rails);
          this.damRails = JSON.parse(new TextDecoder().decode(await r.arrayBuffer()));
        } catch (e) {
          this.damRails = null;
          console.warn("no railings", e);
        }
      }
      if (!this.prefabs.dam)
        this.prefabs.dam = await this.engine.loadGLTF(DAM.terrain);
    } catch (e) {
      console.error(e);
      this.say("COULD NOT LOAD THE DAM");
      this.enterDojo();
      return;
    }
    this.clearLevel();
    this.mode = "mission";
    this.paused = false;
    this.menu.show(false);
    this.world = new World({ hf: this.damHF });
    const L = buildDam(this.world, this.damRails);
    this.L = L;
    const t = this.engine.scene.instantiate(this.prefabs.dam).root;
    t.parent = this.levelRoot;
    this.drawGeo(L.geo, (k) => this.mat[k]);
    this.engine.scene.clearColor = DAM.sky;
    this.sunShadows(true);
    this.mission = new Mission(L.def, this.world, seed);
    for (const g of Object.values(this.guns))
      g.reset();
    this.enemyChars = this.mission.enemies.map((e) => {
      const kind = this.prefabs[e.model] ? e.model : "thug", c = this.prefabs[kind] ? new Character(this.gfx, this.prefabs[kind], kind, this.levelRoot) : null;
      return { c, gun: gunModel(this.gfx, this.prefabs.rifleLo || this.prefabs.rifle, RIFLE, this.levelRoot) };
    });
    this.hostageChars = this.mission.hostages.map(() => this.prefabs.boss ? new Character(this.gfx, this.prefabs.boss, "boss", this.levelRoot) : null);
    this.charges = this.mission.charges.map((c) => {
      const o = this.gfx.node(this.levelRoot, "charge");
      o.setPositionWorld(c.pos);
      o.setRotationWorld(qyaw(c.yaw));
      this.gfx.draw(o, new Geo().box([-0.22, -0.16, -0.08], [0.22, 0.16, 0.08], 1).box([-0.2, -0.12, 0.08], [-0.08, 0.12, 0.14], 1).box([0.08, -0.12, 0.08], [0.2, 0.12, 0.14], 1), this.mat.charge);
      const led = this.gfx.draw(o, new Geo().box([-0.03, 0.1, 0.08], [0.03, 0.14, 0.13], 1), this.mat.ledR);
      const ok = this.gfx.draw(o, new Geo().box([-0.03, 0.1, 0.08], [0.03, 0.14, 0.13], 1), this.mat.ledG);
      setActive(ok, false);
      return { o, led, ok };
    });
    if (this.prefabs.heli) {
      this.heli = this.gfx.node(this.levelRoot, "heli");
      const h = this.engine.scene.instantiate(this.prefabs.heli).root;
      h.parent = this.heli;
      setActive(this.heli, false);
    }
    const idx = this.net.online ? [this.net.id, ...this.net.peers.keys()].sort().indexOf(this.net.id) : 0;
    this.spawn(L.start, L.startYaw, Math.max(0, idx));
    this.sunDir(DAM.sun.dir);
    this.tuneMaterials([DAM.sky[0], DAM.sky[1], DAM.sky[2], 4e-3]);
    this.refreshLights();
    this.say(DAM.title);
    setTimeout(() => this.say("DISARM 3 CHARGES - FREE THE HOSTAGES"), 3500);
    this.sfx.hum(false);
  }
  // Imported models come in with no ambient light and every material has black fog at full density by default:
  // set both for everything in the scene (fog per level: none indoors, a light haze in the sky colour outside)
  tuneMaterials(fog) {
    const seen = /* @__PURE__ */ new Set(), walk = (o) => {
      for (const c of o.children) {
        for (const m of c.getComponents("mesh")) {
          const mt = m.material;
          if (!mt)
            continue;
          const k = mt._index !== void 0 ? mt._index : mt;
          if (seen.has(k))
            continue;
          seen.add(k);
          try {
            if (mt.hasParameter("fogColor"))
              mt.setFogColor(fog);
            if (mt.hasParameter("ambientColor")) {
              const a = mt.ambientColor;
              if (a && a[0] + a[1] + a[2] < 0.01)
                mt.setAmbientColor([0.3, 0.31, 0.34, 1]);
            }
          } catch (e) {
          }
        }
        walk(c);
      }
    };
    walk(this.engine.scene);
    this.fog = fog;
  }
  sunDir(dir) {
    const sun = (this.engine.scene.findByName("Sun") || [])[0];
    if (sun)
      sun.setRotationWorld(qlook(norm(dir)));
  }
  sunShadows(on) {
    const sun = (this.engine.scene.findByName("Sun") || [])[0], l = sun && sun.getComponent("light");
    if (l)
      l.shadows = on;
  }
  spawn(starts, yaw, i = 0) {
    const s = starts[i % starts.length];
    this.p.feet = s.slice();
    this.p.body = s.slice();
    this.p.yaw = yaw;
    this.p.hp = 100;
    this.p.alive = true;
    this.p.pitch = 0;
    this.placeRig(true);
  }
  // ---------- menu ----------
  menuMain() {
    const M = this.menu, online = this.net.online, host = this.net.isHost;
    M.page = "main";
    M.title = "NINETIES ACTION HERO";
    M.sub = online ? `CO-OP ROOM ${this.net.code}  -  ${this.net.peers.size + 1}/3 HEROES${host ? "  -  YOU ARE HOST" : ""}` : "SELECT YOUR MISSION";
    M.info = ["TRIGGER: SHOOT / SELECT   GRIP: GRAB, DISARM, FREE   B/Y: DROP MAG   STICK CLICK: SWAP GUN", `HERO: ${HERO.name} ${HERO.tag}`];
    M.setItems([
      { id: "drill", label: "TRAINING DRILL", note: this.opts.best !== null ? "BEST " + this.opts.best : "" },
      { id: "dam", label: DAM.title, disabled: online && !host, note: online && !host ? "HOST STARTS" : "10 MIN" },
      online ? { id: "leave", label: `LEAVE ROOM ${this.net.code}` } : { id: "host", label: "CO-OP: HOST A ROOM", note: "UP TO 3" },
      online ? { id: "noop", label: "SHARE THE CODE: " + this.net.code, disabled: true } : { id: "join", label: "CO-OP: JOIN A ROOM" },
      { id: "turn", label: "TURNING: " + (this.opts.turn === "snap" ? "SNAP 30" : "SMOOTH") },
      { id: "hand", label: "GUN HAND: " + (this.opts.hand === "R" ? "RIGHT" : "LEFT") }
    ]);
    M.draw();
  }
  menuJoin() {
    const M = this.menu;
    M.page = "join";
    M.title = "JOIN A ROOM";
    M.sub = "CODE: " + (this.joinCode + "____").slice(0, 4).split("").join(" ");
    M.setItems([...CODE_CHARS.split("").map((c) => ({ id: "k" + c, label: c, cell: true })), { id: "back", label: "<", cell: true }, { id: "cancel", label: "X", cell: true }]);
    M.draw();
  }
  menuPause() {
    const M = this.menu, host = this.net.isHost;
    M.page = "pause";
    M.title = "PAUSED";
    M.sub = this.net.online ? "THE MISSION KEEPS RUNNING IN CO-OP" : DAM.title;
    M.setItems([{ id: "resume", label: "RESUME" }, { id: "restart", label: "RESTART MISSION", disabled: !host }, { id: "dojo", label: "ABORT TO THE DOJO", disabled: this.net.online && !host }]);
    M.draw();
  }
  menuEnd(won, why) {
    const M = this.menu, host = this.net.isHost;
    M.page = "end";
    M.title = won ? "MISSION COMPLETE" : "MISSION FAILED";
    M.sub = why;
    const m = this.mission;
    M.info = m ? [`KILLS ${m.kills}   CHARGES ${m.charges.filter((c) => !c.armed).length}/3   HOSTAGES SAFE ${m.hostages.filter((h) => h.safe).length}/2   TIME LEFT ${fmt(m.time)}`] : [];
    M.setItems([{ id: "restart", label: "PLAY AGAIN", disabled: !host }, { id: "dojo", label: "BACK TO THE DOJO", disabled: this.net.online && !host }]);
    M.draw();
    this.menuFront();
    M.show(true);
  }
  menuFront() {
    const h = this.headWorld(), f = forward(this.headYaw());
    this.menu.place([h[0] + f[0] * 1.8, h[1] - 0.1, h[2] + f[2] * 1.8], this.headYaw());
  }
  pick(item) {
    if (!item)
      return;
    this.sfx.play("ui_1");
    const id = item.id;
    if (id === "drill") {
      this.drill.start();
      this.drillShots = 0;
      this.say("DRILL: SHOOT THE TARGETS");
      this.sfx.play("power_1");
    } else if (id === "dam") {
      if (this.net.online)
        this.net.send({ t: "start", level: "dam", seed: this.r() * 1e6 | 0 });
      this.enterMission(1);
    } else if (id === "host") {
      this.net.connect(newCode(this.r), HERO.name);
      this.menu.status = "CONNECTING...";
    } else if (id === "leave") {
      this.net.close();
      this.dropRemotes();
      this.menuMain();
    } else if (id === "join") {
      this.joinCode = "";
      this.menuJoin();
    } else if (id[0] === "k" && this.menu.page === "join") {
      this.joinCode += id.slice(1);
      if (this.joinCode.length >= 4) {
        this.net.connect(this.joinCode, HERO.name);
        this.menu.status = "JOINING " + this.joinCode + "...";
        this.menuMain();
      } else
        this.menuJoin();
    } else if (id === "back") {
      this.joinCode = this.joinCode.slice(0, -1);
      this.menuJoin();
    } else if (id === "cancel")
      this.menuMain();
    else if (id === "turn") {
      this.opts.turn = this.opts.turn === "snap" ? "smooth" : "snap";
      store.set("turn", this.opts.turn);
      this.menuMain();
    } else if (id === "hand") {
      this.opts.hand = this.opts.hand === "R" ? "L" : "R";
      store.set("hand", this.opts.hand);
      this.menuMain();
    } else if (id === "resume") {
      this.paused = false;
      this.menu.show(false);
    } else if (id === "restart") {
      const seed = this.r() * 1e6 | 0;
      if (this.net.online)
        this.net.send({ t: "start", level: "dam", seed });
      this.enterMission(seed);
    } else if (id === "dojo") {
      if (this.net.online)
        this.net.send({ t: "dojo" });
      this.enterDojo();
    }
  }
  // ---------- co-op ----------
  netHandlers() {
    const N2 = this.net;
    N2.on("status", (s) => {
      this.menu.status = s === "online" ? "" : s === "full" ? "ROOM FULL" : s === "offline" ? "" : this.menu.status;
      if (this.mode === "dojo" && this.menu.page !== "join")
        this.menuMain();
      if (s === "online")
        this.say(N2.isHost ? "ROOM " + N2.code + " OPEN" : "JOINED ROOM " + N2.code);
    });
    N2.on("join", (m) => {
      this.say("A HERO JOINED");
      if (N2.isHost && this.mode === "mission")
        N2.send({ t: "start", level: "dam", seed: 1, to: m.id });
      if (this.mode === "dojo")
        this.menuMain();
    });
    N2.on("leave", (m) => {
      const r = this.remotes.get(m.id);
      if (r) {
        this.dropRemoteVisual(r);
        this.remotes.delete(m.id);
      }
      this.say("A HERO LEFT");
      if (this.mode === "dojo")
        this.menuMain();
    });
    N2.on("roster", () => {
      if (this.mode === "dojo")
        this.menuMain();
    });
    N2.on("p", (m) => {
      let r = this.remotes.get(m.f);
      if (!r) {
        r = { id: m.f, pose: m, show: null };
        this.remotes.set(m.f, r);
      }
      r.pose = m;
      r.seen = performance.now();
    });
    N2.on("start", (m) => {
      if (m.f !== N2.host)
        return;
      this.enterMission(m.seed || 1);
    });
    N2.on("dojo", (m) => {
      if (m.f === N2.host && this.mode !== "dojo")
        this.enterDojo();
    });
    N2.on("s", (m) => {
      if (this.mission && !N2.isHost && m.f === N2.host)
        this.mission.applySnapshot(m.s);
    });
    N2.on("ev", (m) => {
      if (!N2.isHost)
        for (const e of m.list)
          this.onEvent(e, true);
    });
    N2.on("hit", (m) => {
      if (N2.isHost && this.mission)
        this.mission.hitEnemy(m.e, m.part, m.dmg, m.f);
    });
    N2.on("hhit", (m) => {
      if (N2.isHost && this.mission)
        this.mission.hitHostage(m.h, m.f);
    });
    N2.on("noise", (m) => {
      if (N2.isHost && this.mission)
        this.mission.heard(m.p);
    });
    N2.on("work", (m) => {
      if (N2.isHost && this.mission)
        this.mission.work(m.k, m.id, m.f, Math.min(0.2, m.dt));
    });
    N2.on("dmg", (m) => this.hurt(m.amt));
    N2.on("revive", () => {
      if (!this.p.alive) {
        this.p.alive = true;
        this.p.hp = 50;
        this.say("BACK ON YOUR FEET");
      }
    });
    N2.on("shot", (m) => {
      this.shotFx(m.o, m.h, m.w, false);
      this.sfx.play(WEAPONS[m.w] ? WEAPONS[m.w].sound : "rifle_1", m.o, 0.9);
    });
  }
  dropRemoteVisual(r) {
    if (r.show) {
      r.show.c && r.show.c.root.destroy();
      r.show.gun && r.show.gun.destroy();
      r.show = null;
    }
  }
  dropRemotes() {
    for (const r of this.remotes.values())
      this.dropRemoteVisual(r);
    this.remotes.clear();
  }
  // ---------- player ----------
  get gunHand() {
    return this.opts.hand === "R" ? this.input.R : this.input.L;
  }
  get offHand() {
    return this.opts.hand === "R" ? this.input.L : this.input.R;
  }
  rootQuat() {
    return qyaw(this.p.yaw);
  }
  toWorld(local) {
    return add(this.p.feet, qrot(this.rootQuat(), local));
  }
  headLocal() {
    return this.input.xr ? this.input.head.pos : [0, DESK_EYE, 0];
  }
  headWorld() {
    return this.toWorld(this.headLocal());
  }
  headQuat() {
    return this.input.xr ? qmul(this.rootQuat(), this.input.head.quat) : qmul(qyaw(this.p.yaw), qaxis([1, 0, 0], this.p.pitch));
  }
  headYaw() {
    return yawOf(norm(((f) => [f[0], 0, f[2]])(qrot(this.headQuat(), [0, 0, -1]))));
  }
  hand(h) {
    if (this.input.xr)
      return { pos: this.toWorld(h.pos), quat: qmul(this.rootQuat(), h.quat), on: h.on };
    const q = this.headQuat(), hp = this.headWorld(), isGun = h === this.gunHand;
    return { pos: add(hp, qrot(q, isGun ? [0.16, -0.2, -0.38] : [-0.12, -0.24, -0.62])), quat: q, on: true };
  }
  placeRig(teleport = false) {
    this.rig.player.setPositionWorld(this.p.feet);
    this.rig.player.setRotationWorld(this.rootQuat());
    if (this.rig.cam) {
      this.rig.cam.setPositionLocal([0, DESK_EYE, 0]);
      this.rig.cam.setRotationLocal(qaxis([1, 0, 0], this.p.pitch));
    }
  }
  locomotion(dt) {
    const I = this.input, xr = I.xr, moveStick = this.opts.hand === "R" ? I.L.stick : I.R.stick, turnStick = this.opts.hand === "R" ? I.R.stick : I.L.stick;
    const hl = this.headLocal(), headXZ = this.toWorld([hl[0], 0, hl[2]]);
    const res = this.world.move(this.p.body, headXZ[0] - this.p.body[0], headXZ[2] - this.p.body[2]);
    this.p.feet[0] += res[0] - headXZ[0];
    this.p.feet[2] += res[2] - headXZ[2];
    this.p.body = res;
    let mx = 0, mz = 0;
    const hy = this.headYaw(), f = forward(hy), r = right(hy);
    if (xr) {
      const s = moveStick;
      if (Math.hypot(s[0], s[1]) > 0.15) {
        mx = f[0] * -s[1] + r[0] * s[0];
        mz = f[2] * -s[1] + r[2] * s[0];
      }
    } else {
      const k = (c) => I.key(c) ? 1 : 0, fw = k("KeyW") - k("KeyS"), sd = k("KeyD") - k("KeyA");
      mx = f[0] * fw + r[0] * sd;
      mz = f[2] * fw + r[2] * sd;
      this.p.yaw -= I.mouse.dx * 25e-4;
      this.p.pitch = clamp2(this.p.pitch - I.mouse.dy * 25e-4, -1.4, 1.4);
    }
    const sp = this.p.alive ? SPEED : 0.4, l = Math.hypot(mx, mz);
    if (l > 1e-3) {
      const k = sp * dt * Math.min(1, l) / l, b = this.world.move(this.p.body, mx * k, mz * k);
      this.p.feet[0] += b[0] - this.p.body[0];
      this.p.feet[2] += b[2] - this.p.body[2];
      this.p.stepAcc += distXZ(b, this.p.body);
      this.p.body = b;
    }
    this.p.feet[1] = this.p.body[1];
    if (this.p.stepAcc > 0.62) {
      this.p.stepAcc = 0;
      this.sfx.play(this.mode === "dojo" ? ["step_wood_1", "step_wood_2", "step_wood_3", "step_wood_4"] : ["step_concrete_1", "step_concrete_2", "step_concrete_3", "step_concrete_4"], this.p.body, 0.35);
    }
    if (xr) {
      let turn = 0;
      if (this.opts.turn === "snap") {
        if (Math.abs(turnStick[0]) > 0.7) {
          if (!this.snapped) {
            turn = -Math.sign(turnStick[0]) * SNAP;
            this.snapped = true;
          }
        } else if (Math.abs(turnStick[0]) < 0.3)
          this.snapped = false;
      } else if (Math.abs(turnStick[0]) > 0.2)
        turn = -turnStick[0] * 2.2 * dt;
      if (turn) {
        const before = this.headWorld();
        this.p.yaw += turn;
        const after = this.headWorld();
        this.p.feet[0] += before[0] - after[0];
        this.p.feet[2] += before[2] - after[2];
      }
    }
    this.placeRig();
  }
  hurt(amt) {
    if (!this.p.alive || this.mode !== "mission")
      return;
    this.p.hp -= amt;
    this.sfx.play(["hurt_1", "hurt_2", "hurt_3"], null, 0.8);
    this.input.haptic(this.input.L, 0.9, 80);
    this.input.haptic(this.input.R, 0.9, 80);
    if (this.p.hp <= 0) {
      this.p.hp = 0;
      this.p.alive = false;
      this.say(this.net.online && this.net.peers.size ? "YOU ARE DOWN - A TEAMMATE CAN REVIVE YOU" : "YOU ARE DOWN");
    }
  }
  // ---------- weapons (handling ported from You Can't Hide) ----------
  // The rifle hangs across your front and the pistol sits on the gun-side hip; grip with the empty gun hand at one to draw it,
  // grip again with the gun in hand to put it back. Magazines come from the pouch on the other side of the belt. All offsets are
  // from the head, -z forward, turned with the body (You Can't Hide's RIG / HOLSTER_ROT), mirrored for a left-handed player.
  bodyPt(off) {
    const m = this.opts.hand === "R" ? 1 : -1, h = this.headWorld();
    return add(add(h, qrot(qyaw(this.bodyYaw ?? this.headYaw()), [off[0] * m, 0, off[2] + this.bodyBack()])), [0, off[1], 0]);
  }
  // You Can't Hide's SELF_BACK: your own body sits a little behind your eyes, and up to 25 cm further back as you look down (real eyes
  // swing forward over the chest), so looking down shows your chest and gear, not the inside of the collar. The gear moves with it.
  bodyBack() {
    const f = qrot(this.headQuat(), [0, 0, -1]);
    return 0.05 + 0.25 * Math.max(0, -f[1]);
  }
  holsterPose(id) {
    const m = this.opts.hand === "R" ? 1 : -1, y = qyaw(this.bodyYaw ?? this.headYaw());
    const r = id === "rifle" ? qmul(qaxis([0, 0, 1], 0.25 * m), qaxis([0, 1, 0], 1.45 * m)) : qaxis([1, 0, 0], -1.5);
    return { pos: this.bodyPt(HOLSTER[id]), quat: qmul(y, r) };
  }
  gunSpec(id = this.gunId) {
    return id === "pistol" ? PISTOL : RIFLE;
  }
  gunPose() {
    const gh = this.hand(this.gunHand), oh = this.hand(this.offHand), spec = this.gunSpec(), xr = this.input.xr;
    let q = gh.quat;
    if (this.support && this.gunId === "rifle" && xr) {
      const d = sub(oh.pos, gh.pos);
      if (len(d) > 0.15) {
        const f = spec.fore, e = Math.atan2(f[1], -f[2]);
        q = qmul(qlook(norm(d), qrot(gh.quat, [0, 1, 0])), qaxis([1, 0, 0], -e));
      }
    } else if (this.gunId === "pistol" && xr)
      q = qmul(q, qaxis([1, 0, 0], PISTOL.tilt));
    q = qmul(q, qaxis([1, 0, 0], this.kick));
    return { pos: addScaled(gh.pos, qrot(q, [0, 0, 1]), this.kick * 0.25), quat: q, spec };
  }
  // what a hand is next to (the same lookup draws the green marker, so you grab exactly what is lit)
  zoneFor(isGunHand, pos) {
    const obj = this.gunId && this.gunObj[this.gunId], spec = this.gunSpec();
    if (isGunHand) {
      if (this.gunId)
        return null;
      let best = null, bd = 1e9;
      for (const id of ["rifle", "pistol"]) {
        const d = dist(pos, this.holsterPose(id).pos), r = id === "rifle" ? 0.22 : 0.2;
        if (d < r && d < bd) {
          bd = d;
          best = id;
        }
      }
      return best;
    }
    if (this.heldMag || this.support || this.rackG)
      return null;
    if (obj) {
      if (dist(pos, gunPoint(obj, spec.rack)) < 0.11)
        return "rack";
      if (this.gunId === "rifle" && dist(pos, gunPoint(obj, spec.fore)) < 0.2)
        return "fore";
    }
    if (dist(pos, this.bodyPt(HOLSTER.pouch)) < 0.17)
      return "pouch";
    return null;
  }
  zonePos(z) {
    const obj = this.gunId && this.gunObj[this.gunId];
    return z === "rack" ? gunPoint(obj, this.gunSpec().rack) : z === "fore" ? gunPoint(obj, this.gunSpec().fore) : z === "pouch" ? this.bodyPt(HOLSTER.pouch) : this.holsterPose(z).pos;
  }
  nearWork(pos) {
    return (this.workSpots || []).some((p) => dist(pos, p) < 0.5);
  }
  weapons(dt) {
    const I = this.input, xr = I.xr;
    if (!xr && !this.gunId)
      this.gunId = "rifle";
    const id = this.gunId, G = id && this.guns[id], obj = id && this.gunObj[id];
    this.kick *= Math.exp(-14 * dt);
    for (const k of ["rifle", "pistol"]) {
      const o = this.gunObj[k], inHand = k === id, show = this.mode !== "loading" && (inHand || xr && this.mode !== "boot");
      setActive(o, show);
      if (!show || inHand)
        continue;
      const hp = this.holsterPose(k);
      o.setPositionWorld(hp.pos);
      o.setRotationWorld(hp.quat);
    }
    let pose = null;
    if (obj) {
      pose = this.gunPose();
      obj.setPositionWorld(pose.pos);
      obj.setRotationWorld(pose.quat);
    }
    const gh = this.hand(this.gunHand), oh = this.hand(this.offHand);
    this.flashlight(obj, pose);
    this.reticleTick(obj, pose);
    const zg = xr ? this.zoneFor(true, gh.pos) : null, zo = xr ? this.zoneFor(false, oh.pos) : null;
    if (zg !== this.zoneG && zg)
      I.haptic(this.gunHand, 0.25, 15);
    if (zo !== this.zoneO && zo)
      I.haptic(this.offHand, 0.25, 15);
    this.zoneG = zg;
    this.zoneO = zo;
    this.zoneHint(zo || zg);
    if (this.menuActive()) {
      if (G)
        G.held = xr ? I.down(this.gunHand, "trigger") : I.mouse.down;
      return;
    }
    if (xr) {
      if (I.pressed(this.gunHand, "squeeze")) {
        if (id && !this.nearWork(gh.pos)) {
          this.gunId = null;
          this.support = false;
          this.rackG = null;
          this.sfx.play("clink_1", gh.pos, 0.5);
          I.haptic(this.gunHand, 0.4, 30);
          return;
        }
        if (!id && zg) {
          this.gunId = zg;
          this.sfx.play("clink_1", gh.pos, 0.6);
          I.haptic(this.gunHand, 0.5, 30);
          return;
        }
      }
      if (I.pressed(this.offHand, "squeeze") && zo) {
        I.haptic(this.offHand, 0.5, 30);
        if (zo === "rack")
          this.rackG = { start: this.gunLocal(obj, oh.pos), done: false };
        else if (zo === "fore")
          this.support = true;
        else if (zo === "pouch") {
          const k = id || "rifle";
          if (this.guns[k].takeMag()) {
            this.heldMag = k;
            this.sfx.play("clink_1", oh.pos, 0.5);
          } else
            this.sfx.play("error", oh.pos, 0.5);
        }
      }
      if (I.released(this.offHand, "squeeze")) {
        this.support = false;
        this.rackG = null;
        if (this.heldMag) {
          this.guns[this.heldMag].putBackMag();
          this.heldMag = null;
        }
      }
      if (I.pressed(this.offHand, "a")) {
        this.light = !this.light;
        this.sfx.play("click", oh.pos, 0.4);
      }
    } else {
      if (I.keyPressed("KeyQ")) {
        this.gunId = id === "rifle" ? "pistol" : "rifle";
        this.sfx.play("clink_1", pose.pos, 0.6);
        return;
      }
      if (I.keyPressed("KeyT")) {
        this.light = !this.light;
        this.sfx.play("click", pose.pos, 0.4);
      }
    }
    if (!G) {
      setActive(this.magObj, false);
      return;
    }
    if (this.rackG && !this.rackG.done && this.gunLocal(obj, oh.pos)[2] - this.rackG.start[2] > 0.045) {
      this.rackG.done = true;
      G.rack();
      this.sfx.play(G.def.rack, pose.pos, 0.8);
      I.haptic(this.offHand, 0.8, 50);
      I.haptic(this.gunHand, 0.4, 50);
    }
    if (this.heldMag) {
      setActive(this.magObj, true);
      this.magObj.setPositionWorld(oh.pos);
      this.magObj.setRotationWorld(oh.quat);
      this.magObj.setScalingLocal(this.heldMag === "pistol" ? [0.8, 0.45, 0.65] : [1, 1, 1]);
      if (this.heldMag === id && !G.hasMag && dist(oh.pos, gunPoint(obj, pose.spec.well)) < 0.1 && G.seatMag()) {
        this.heldMag = null;
        this.sfx.play(G.def.magIn, pose.pos);
        I.haptic(this.offHand, 0.8, 40);
        I.haptic(this.gunHand, 0.5, 40);
      }
    } else
      setActive(this.magObj, false);
    if (xr ? I.pressed(this.gunHand, "a") : I.keyPressed("KeyR")) {
      if (G.ejectMag()) {
        this.sfx.play(G.def.magOut, pose.pos);
        this.dropFx(gunPoint(obj, pose.spec.well));
        I.haptic(this.gunHand, 0.4, 30);
      }
      if (!xr)
        this.deskReload = 1.1;
    }
    if (this.deskReload > 0) {
      this.deskReload -= dt;
      if (this.deskReload <= 0 && G.quickReload()) {
        this.sfx.play(G.def.magIn, pose.pos);
        this.sfx.play(G.def.rack, pose.pos, 0.6);
      }
    }
    if (xr && I.pressed(this.gunHand, "b") && G.release()) {
      this.sfx.play(G.def.rack, pose.pos, 0.7);
      I.haptic(this.gunHand, 0.6, 40);
    }
    if ((xr ? I.pressed(this.gunHand, "stickBtn") : I.keyPressed("KeyV")) && G.def.auto) {
      G.toggleMode();
      this.sfx.play("click", pose.pos, 0.5);
      this.say(G.mode === "auto" ? "FULL AUTO" : "SEMI AUTO");
    }
    const down = xr ? I.down(this.gunHand, "trigger") : I.mouse.down && I.mouse.locked;
    const n = this.p.alive ? G.trigger(down, dt) : 0;
    if (G.click)
      this.sfx.play("click", pose.pos, 0.7);
    for (let i = 0; i < n; i++)
      this.fire(obj, pose.spec, G);
  }
  gunLocal(obj, p) {
    return qrot(qconj(obj.getRotationWorld([0, 0, 0, 1])), sub(p, obj.getPositionWorld([0, 0, 0])));
  }
  zoneHint(z) {
    const show = !!z && this.input.xr;
    setActive(this.zoneMark, show);
    this.zoneTag.show(show);
    if (!show)
      return;
    const p = this.zonePos(z), h = this.headWorld();
    this.zoneMark.setPositionWorld(p);
    const G = this.guns[this.gunId || "rifle"];
    const toEye = norm(sub(h, p));
    this.zoneTag.place(add(addScaled(p, toEye, 0.07), [0, 0.08, 0]), yawOf(norm(sub([h[0], 0, h[2]], [p[0], 0, p[2]]))) + Math.PI);
    this.zoneTag.set([{ rifle: "RIFLE", pistol: "PISTOL", pouch: "MAGAZINE x" + G.reserve, rack: "CHARGING HANDLE", fore: "FOREGRIP" }[z]], { center: true });
    this.zoneTag.flush();
  }
  // The weapon light, switched by its intensity (You Can't Hide: showing / hiding lights costs a shader rebuild). Wonderland's spot
  // lights draw nothing with this project's pipelines, so the beam is a point light riding just in front of whatever the gun points
  // at: the same pool of light a torch throws, dimming with distance and gone past TORCH_RANGE.
  flashlight(obj, pose) {
    const L = this.torch;
    if (!L)
      return;
    const on = !!(obj && this.light && this.mode !== "loading");
    if (!on) {
      L.c.intensity = 0;
      return;
    }
    const o = gunPoint(obj, pose.spec.light), d = gunDir(obj), hit = this.world.ray(o, d, TORCH_RANGE), t = hit ? hit.t : TORCH_RANGE;
    L.o.setPositionWorld(addScaled(o, d, Math.max(0.05, t - Math.min(TORCH_UP, t * 0.3))));
    L.c.intensity = hit ? TORCH_I * clamp2(1.15 - t / TORCH_RANGE, 0.15, 1) : 0;
  }
  // Wonderland only draws a limited number of lights (about 11), and lights switched on later go to the back of the queue: after a
  // level adds its lamps, switch the lamps off for a frame and back on so the weapon light is ahead of them (in the dojo it was
  // left out). Toggling the weapon light itself does not help: checked in the editor preview.
  refreshLights() {
    const all = this.levelRoot.children.filter((o) => o.name === "lamp").map((o) => o.getComponent("light")).filter(Boolean);
    for (const c of all)
      c.active = false;
    this.lightsBack = all;
    this.lightsWait = 0;
  }
  // Red dot (You Can't Hide's holographic sight): the reticle sits far down the sight line, on the point of aim, and shows only while
  // an eye looks through the sight window, so it stays put wherever your eye is behind the glass and goes when you look past it.
  // It is placed at the first thing the sight line hits (up to 50 m) and scaled with distance, so it keeps its angular size.
  reticleTick(obj, pose) {
    const R = this.reticle;
    if (!R)
      return;
    const xr = this.input.xr, W = pose && pose.spec.win;
    let vis = false;
    if (obj && xr && W) {
      const eyes = (this.input.eyes && this.input.eyes.length ? this.input.eyes : [this.input.head.pos]).map((e) => this.gunLocal(obj, this.toWorld(e)));
      vis = eyes.some((e) => {
        if (e[2] <= W.z + 0.01 || e[2] > 0.6)
          return false;
        const f = [0, W.y, -50], t = (W.z - e[2]) / (f[2] - e[2]), px = e[0] + (f[0] - e[0]) * t, py = e[1] + (f[1] - e[1]) * t;
        return Math.abs(px) < W.hx && Math.abs(py - W.y) < W.hy;
      });
    }
    this.reticleOn = vis;
    setActive(R, vis);
    if (!vis)
      return;
    const o = gunPoint(obj, [0, W.y, W.z]), d = gunDir(obj), hit = this.world.ray(o, d, 50), D = Math.max(1.5, (hit ? hit.t : 50) - 0.05);
    R.setPositionWorld(addScaled(o, d, D));
    R.setRotationWorld(qmul(pose.quat, qaxis([1, 0, 0], Math.PI / 2)));
    R.setScalingLocal([D, D, D]);
  }
  fire(obj, spec, G) {
    const o = gunPoint(obj, spec.muzzle), d0 = gunDir(obj), s = G.def.spread * (this.support || !this.input.xr ? 1 : 1.8);
    const d = norm([d0[0] + (this.r() - 0.5) * 2 * s, d0[1] + (this.r() - 0.5) * 2 * s, d0[2] + (this.r() - 0.5) * 2 * s]);
    const back = -spec.muzzle[2], o0 = addScaled(o, d, -back), hit0 = this.raycastShot(o0, d, G.def.range + back), hit = hit0 && { ...hit0, t: hit0.t - back };
    const hp = addScaled(o, d, hit ? Math.max(0.02, hit.t) : G.def.range);
    this.sfx.play(G.def.sound, o, 1);
    this.input.haptic(this.gunHand, 1, 50);
    if (this.support)
      this.input.haptic(this.offHand, 0.5, 40);
    this.kick += (this.support ? 0.03 : 0.07) * G.def.recoil;
    this.shotFx(o, hp, this.gunId, true);
    if (this.net.online)
      this.net.send({ t: "shot", o: o.map(r3), h: hp.map(r3), w: this.gunId });
    if (this.mission) {
      if (this.net.isHost)
        this.mission.heard(o);
      else if (this.r() < 0.3)
        this.net.send({ t: "noise", p: o.map(r3) });
    }
    if (!hit)
      return;
    if (hit.kind === "enemy") {
      const dmg = G.def.dmg * (hit.part === "head" ? G.def.headMul : hit.part === "limb" ? 0.7 : 1);
      this.sfx.play(["impact_1", "impact_2"], hp, 0.8);
      if (this.net.isHost)
        this.mission.hitEnemy(hit.id, hit.part, dmg, this.net.id || "me");
      else
        this.net.send({ t: "hit", e: hit.id, part: hit.part, dmg });
    } else if (hit.kind === "hostage") {
      if (this.net.isHost)
        this.mission.hitHostage(hit.id, "me");
      else
        this.net.send({ t: "hhit", h: hit.id });
    } else if (hit.kind === "target") {
      const t = this.targets[hit.id];
      this.sfx.play("kick_1", hp, 0.8);
      t.hits++;
      if (this.drill && this.drill.state === "run") {
        if (this.drill.hit(hit.id))
          this.say("HIT");
      } else if (!t.mover) {
        t.up = false;
        t.downT = 2.5;
      }
    } else
      this.sfx.play(["impact_3", "impact_4"], hp, 0.6);
    if (this.drill && this.drill.state === "run")
      this.drill.shots++;
  }
  // nearest thing a bullet hits: world, terrorists, hostages, dojo targets
  raycastShot(o, d, range) {
    const w = this.world.ray(o, d, range);
    let best = w ? { t: w.t, kind: "world" } : null;
    const near = (h) => !best || h.t < best.t;
    if (this.mission) {
      this.mission.enemies.forEach((e, i) => {
        if (!e.alive)
          return;
        const h = hitPerson(o, d, e.pos, e.yaw, "stand", range);
        if (h && near(h))
          best = { t: h.t, kind: "enemy", id: i, part: h.part };
      });
      this.mission.hostages.forEach((hs, i) => {
        if (hs.dead || hs.safe)
          return;
        const h = hitPerson(o, d, hs.pos, hs.yaw, hs.freed ? "stand" : "kneel", range);
        if (h && near(h))
          best = { t: h.t, kind: "hostage", id: i };
      });
    }
    if (this.mode === "dojo" && this.targets)
      this.targets.forEach((tg, i) => {
        if (tg.rise < 0.6)
          return;
        const p = tg.o.getPositionWorld([0, 0, 0]);
        if (Math.abs(d[2]) < 1e-6)
          return;
        const t = (p[2] - o[2]) / d[2];
        if (t <= 0)
          return;
        const x = o[0] + d[0] * t - p[0], y = o[1] + d[1] * t - p[1];
        if (Math.abs(x) < 0.28 && y > 0 && y < 0.85 && near({ t }))
          best = { t, kind: "target", id: i };
      });
    return best;
  }
  shotFx(o, h, w, mine) {
    const dir = sub(h, o), l = len(dir);
    if (l < 1e-3)
      return;
    const q = qlook(scale(dir, 1 / l));
    const tr = this.take("tracer", 0.06);
    if (tr) {
      tr.o.setPositionWorld(o);
      tr.o.setRotationWorld(q);
      tr.o.setScalingLocal([1, 1, l]);
    }
    const fl = this.take("flash", 0.045);
    if (fl) {
      fl.o.setPositionWorld(o);
      fl.o.setRotationWorld(q);
    }
    const pf = this.take("puff", 0.3);
    if (pf) {
      pf.o.setPositionWorld(h);
      pf.o.setScalingLocal([1, 1, 1]);
    }
  }
  dropFx(p) {
    const pf = this.take("puff", 0.6);
    if (pf) {
      pf.o.setPositionWorld(p);
      pf.o.setScalingLocal([0.4, 1.4, 0.8]);
      pf.fall = 0;
    }
  }
  take(kind, life) {
    const pool = this.pools[kind], it = pool.find((x) => x.t <= 0) || pool[0];
    it.t = life;
    setActive(it.o, true);
    it.fall = void 0;
    return it;
  }
  tickFx(dt) {
    for (const pool of Object.values(this.pools))
      for (const it of pool)
        if (it.t > 0) {
          it.t -= dt;
          if (it.fall !== void 0) {
            it.fall += dt;
            it.o.translateWorld([0, -dt * it.fall * 9.8, 0]);
          }
          if (it.t <= 0)
            setActive(it.o, false);
        }
  }
  // ---------- objectives ----------
  interact(dt) {
    if (!this.mission || !this.p.alive) {
      this.label.show(false);
      this.workSpots = [];
      return;
    }
    const hands = this.input.xr ? [this.input.L, this.input.R].map((h) => ({ h, ...this.hand(h) })) : [{ h: null, ...this.hand(this.offHand) }];
    const holding = (h) => this.input.xr ? this.input.down(h, "squeeze") : this.input.key("KeyF");
    const reach = this.input.xr ? 0.45 : 1.6, head = this.headWorld();
    let shown = null;
    const spots = this.workSpots = [];
    const check = (kind, id, pos, prog, txt) => {
      spots.push(pos);
      const near = hands.some((H) => dist(this.input.xr ? H.pos : head, pos) < reach);
      if (dist(head, pos) < 3)
        shown = shown || { pos, prog, txt: near ? "HOLD GRIP" : txt };
      if (near && hands.some((H) => (this.input.xr ? dist(H.pos, pos) < reach : true) && holding(H.h))) {
        if (this.net.isHost)
          this.mission.work(kind, id, this.net.id || "me", dt);
        else {
          const k = kind + id;
          this.workAcc[k] = (this.workAcc[k] || 0) + dt;
          if (this.workAcc[k] > 0.1) {
            this.net.send({ t: "work", k: kind, id, dt: this.workAcc[k] });
            this.workAcc[k] = 0;
          }
        }
        if (this.r() < dt * 6)
          this.sfx.play(kind === "disarm" ? "snip_1" : "unlock", pos, 0.4);
      }
    };
    this.mission.charges.forEach((c, i) => {
      if (c.armed)
        check("disarm", i, c.pos, c.prog, "CHARGE - DISARM");
    });
    this.mission.hostages.forEach((h, i) => {
      if (!h.freed && !h.dead)
        check("free", i, add(h.pos, [0, 0.9, 0]), h.prog, "HOSTAGE - FREE");
    });
    for (const r of this.remotes.values()) {
      if (!r.pose || r.pose.alive !== false)
        continue;
      const hp = r.pose.h.slice(0, 3);
      if (dist(head, hp) < 3)
        shown = shown || { pos: hp, prog: (r.revive || 0) / 2, txt: "TEAMMATE DOWN" };
      if (hands.some((H) => dist(this.input.xr ? H.pos : head, hp) < (this.input.xr ? 0.5 : 1.8) && holding(H.h))) {
        r.revive = (r.revive || 0) + dt;
        if (r.revive > 2) {
          r.revive = 0;
          this.net.send({ t: "revive", to: r.id });
          this.say("TEAMMATE REVIVED");
        }
      }
    }
    if (shown) {
      this.label.show(true);
      this.label.place(add(shown.pos, [0, 0.35, 0]), yawOf(norm(sub([head[0], 0, head[2]], [shown.pos[0], 0, shown.pos[2]]))) + Math.PI);
      this.label.set([shown.txt], { bar: shown.prog, center: true });
    } else
      this.label.show(false);
  }
  // ---------- mission events ----------
  onEvent(e, remote = false) {
    const m = this.mission;
    if (e.t === "eshot" && m) {
      const en = m.enemies[e.e];
      this.sfx.play(["rifle_1", "rifle_2"], e.o, 0.9, 0.92);
      this.shotFx(e.o, e.to, "rifle", false);
      if (e.hit && e.hit === (this.net.id || "me"))
        this.hurt(e.dmg);
      else if (e.hit && !remote && this.net.isHost && this.net.online)
        this.net.send({ t: "dmg", to: e.hit, amt: e.dmg });
    } else if (e.t === "say")
      this.say(e.msg);
    else if (e.t === "kill")
      this.sfx.play(["hurt_1", "hurt_2"], m && m.enemies[e.e] ? m.enemies[e.e].pos : null, 0.7);
    else if (e.t === "shout") {
    } else if (e.t === "disarmed")
      this.sfx.play("ok", m && m.charges[e.id].pos);
    else if (e.t === "freed")
      this.sfx.play("unlock", m && m.hostages[e.id].pos);
    else if (e.t === "won" || e.t === "lost") {
      this.say(e.msg);
      this.sfx.play(e.t === "won" ? "ok" : ["boom_1", "boom_2"]);
      this.menuEnd(e.t === "won", e.msg);
    }
  }
  // ---------- frame ----------
  modal() {
    return this.menu.visible && (this.mode === "loading" || this.paused || !!(this.mission && (this.mission.phase === PHASE.WON || this.mission.phase === PHASE.LOST)));
  }
  menuActive() {
    return this.modal() || this.menu.visible && this.aimingMenu;
  }
  tick(dt) {
    const I = this.input;
    I.update();
    if (this.mode === "boot") {
      I.endFrame();
      return;
    }
    if (this.mode === "mission" && (I.pressed(I.L, "menu") || I.keyPressed("Escape") || I.keyPressed("KeyP"))) {
      this.paused = !this.paused;
      if (this.paused) {
        this.menuPause();
        this.menuFront();
        this.menu.show(true);
      } else
        this.menu.show(false);
    }
    this.locomotion(dt);
    this.pointer();
    if (this.mode !== "loading")
      this.weapons(dt);
    if (this.mode === "mission" && this.mission)
      this.tickMission(dt);
    if (this.mode === "dojo")
      this.tickDojo(dt);
    this.interact(dt);
    this.poseBody();
    this.poseRemotes(dt);
    this.tickFx(dt);
    this.hud(dt);
    this.menu.update(dt);
    this.menu.flush();
    this.wrist.flush();
    this.banner.flush();
    this.label.flush();
    const h = this.headWorld();
    this.sfx.listener(h, qrot(this.headQuat(), [0, 0, -1]), qrot(this.headQuat(), [0, 1, 0]));
    this.netTick(dt);
    if (this.needTune && this.fog) {
      this.needTune = false;
      this.tuneMaterials(this.fog);
    }
    if (this.lightsBack) {
      if (this.lightsWait = (this.lightsWait || 0) + 1, this.lightsWait > 1) {
        for (const c of this.lightsBack)
          c.active = true;
        this.lightsBack = null;
        this.lightsWait = 0;
      }
    }
    I.endFrame();
  }
  pointer() {
    const I = this.input;
    setActive(this.laser, false);
    this.aimingMenu = false;
    if (!this.menu.visible)
      return;
    const h = I.xr ? this.hand(this.gunHand) : { pos: this.headWorld(), quat: this.headQuat() }, d = qrot(h.quat, [0, 0, -1]);
    const px = this.menu.hit(h.pos, d), click = I.xr ? I.pressed(this.gunHand, "trigger") : I.mouse.clicked && I.mouse.locked;
    this.aimingMenu = !!px && px.t < 12;
    if (!this.modal() && !this.aimingMenu) {
      this.menu.pointer(null, false);
      return;
    }
    if (I.xr) {
      setActive(this.laser, true);
      this.laser.setPositionWorld(h.pos);
      this.laser.setRotationWorld(h.quat);
      this.laser.setScalingLocal([1, 1, px ? px.t : 3]);
    }
    const item = this.menu.pointer(px, click);
    if (item)
      this.pick(item);
  }
  tickDojo(dt) {
    const D = this.drill;
    D.update(dt);
    this.targets.forEach((t, i) => {
      if (t.downT > 0) {
        t.downT -= dt;
        if (t.downT <= 0 && D.state !== "run")
          t.up = true;
      }
      t.rise += ((t.up ? 1 : 0) - t.rise) * Math.min(1, dt * 10);
      if (t.mover) {
        const M = DOJO.mover, x = (M.x0 + M.x1) / 2 + Math.sin(performance.now() / 1e3 * M.speed / ((M.x1 - M.x0) / 2)) * (M.x1 - M.x0) / 2;
        t.o.setPositionWorld([x, 0.5, M.z]);
      }
      t.board.setRotationLocal(qaxis([1, 0, 0], -(1 - t.rise) * Math.PI / 2));
    });
    if (D.state === "done" && !this.drillShown) {
      this.drillShown = true;
      const s = D.score();
      if (this.opts.best === null || s > this.opts.best) {
        this.opts.best = s;
        store.set("best", s);
      }
      this.say(`DRILL ${D.hits}/10 IN ${D.t.toFixed(1)} S - SCORE ${s}`);
      this.menuMain();
      for (const t of this.targets)
        t.up = true;
    }
    if (D.state === "run")
      this.drillShown = false;
    if (this.display) {
      const y = DOJO.hero.yaw + Math.sin(performance.now() / 3e3) * 0.6, base = [DOJO.hero.pos[0], 0.25, DOJO.hero.pos[2]];
      this.display.place(base, y);
      this.display.legs(0, false);
      const f = forward(y), g = add(addScaled(addScaled(base, f, 0.2), right(y), 0.1), [0, 1.2, 0]);
      this.displayGun.setPositionWorld(g);
      this.displayGun.setRotationWorld(qlook(norm(add(f, [0, -0.35, 0]))));
      this.poseHands(this.display, y, "R", "L", this.displayGun, RIFLE, null, null, true);
    }
  }
  tickMission(dt) {
    const m = this.mission, N2 = this.net;
    if (N2.isHost) {
      const players = [{ id: N2.id || "me", head: this.headWorld(), feet: this.p.body.slice(), alive: this.p.alive }];
      for (const r of this.remotes.values())
        if (r.pose && performance.now() - r.seen < 3e3)
          players.push({ id: r.id, head: r.pose.h.slice(0, 3), feet: r.pose.b.slice(0, 3), alive: r.pose.alive !== false });
      const evs = m.update(dt, players).slice();
      for (const e of evs)
        this.onEvent(e);
      if (N2.online && evs.length)
        N2.send({ t: "ev", list: evs.filter((e) => e.t !== "shout").map((e) => e.o ? { ...e, o: e.o.map(r3), to: e.to.map(r3) } : e) });
    } else
      m.tickClient(dt);
    const head = this.headWorld();
    m.enemies.forEach((e, i) => {
      const ec = this.enemyChars[i];
      if (!ec)
        return;
      const c = ec.c, far = dist(head, e.pos) > 70;
      if (c) {
        c.setVisible(!far || e.state === "dead");
        if (far) {
          setActive(ec.gun, false);
          return;
        }
        c.place(e.pos, e.yaw);
      }
      if (e.state === "dead") {
        if (c) {
          c.legs(0, false);
          c.die(e.deadT);
        }
        setActive(ec.gun, false);
        return;
      }
      setActive(ec.gun, true);
      const f = forward(e.yaw), r = right(e.yaw), alert = e.state === "alert", grip = add(addScaled(addScaled(e.pos, f, alert ? 0.3 : 0.22), r, 0.14), [0, alert ? 1.33 : 1.08, 0]);
      let aim2 = alert && e.lastSeen ? norm(sub(e.lastSeen, add(grip, [0, 0.1, 0]))) : norm(add(f, [0, alert ? 0 : -0.55, 0]));
      if (alert && Math.abs(aim2[0] * f[0] + aim2[2] * f[2]) < 0.4)
        aim2 = f;
      ec.gun.setPositionWorld(grip);
      ec.gun.setRotationWorld(qlook(aim2));
      if (c) {
        c.legs(e.walkPhase, e.moving);
        c.holdGun(grip, gunPoint(ec.gun, RIFLE.fore));
      }
    });
    m.hostages.forEach((h, i) => {
      const c = this.hostageChars[i];
      if (!c)
        return;
      c.setVisible(!h.safe);
      if (h.safe)
        return;
      c.place(h.dead ? h.pos : h.freed ? h.pos : add(h.pos, [0, -(c.len.legL ? c.len.legL[1] * 0.92 : 0.45), 0]), h.yaw);
      if (h.dead) {
        c.legs(0, false);
        c.die(h.deadT = (h.deadT || 0) + dt);
      } else if (h.freed) {
        c.legs(h.walk = (h.walk || 0) + dt * 8, true);
        c.armsDown();
      } else {
        c.kneel();
        c.handsOnHead();
      }
    });
    m.charges.forEach((c, i) => {
      const v = this.charges[i];
      if (!v)
        return;
      setActive(v.ok, !c.armed);
      setActive(v.led, c.armed && performance.now() % 1e3 < 500);
    });
    if (this.heli) {
      const show = m.phase === PHASE.EXTRACT || m.phase === PHASE.WON;
      setActive(this.heli, show);
      if (show) {
        const k = clamp2(1 - m.extractT / 8, 0, 1), lz = m.def.lz;
        this.heli.setPositionWorld([lz[0] - k * 30, lz[1] + 0.05 + k * k * 45, lz[2] + k * 20]);
        this.heli.setRotationWorld(qyaw(-Math.PI / 2 + k * 0.6));
      }
    }
  }
  poseBody() {
    if (!this.body)
      return;
    const xr = this.input.xr;
    this.body.setVisible(xr && this.mode !== "boot");
    if (!xr)
      return;
    const h = this.headWorld(), feet = this.p.body, crouch = clamp2(h[1] - feet[1], 0.6, 1.75), y = this.bodyYaw = this.turnBody();
    this.body.place(addScaled([h[0], feet[1] - (1.7 - crouch), h[2]], forward(y), -this.bodyBack()), y);
    this.body.legs(0, false);
    const gs = this.opts.hand, os = gs === "R" ? "L" : "R", gun = this.gunId ? this.gunObj[this.gunId] : null, spec = this.gunSpec();
    this.poseHands(this.body, y, gs, os, gun, spec, this.hand(this.gunHand), this.hand(this.offHand), this.support && this.gunId === "rifle", this.gunId === "pistol");
  }
  // You Can't Hide: the body faces between where you look and where your hands are (both hands out in front: halfway to them) and
  // catches up smoothly past 5 degrees, so turning to aim does not leave the support arm reaching across the chest.
  turnBody() {
    const hy = this.headYaw();
    let want = hy;
    const L = this.hand(this.input.L), R = this.hand(this.input.R), h = this.headWorld();
    if (L.on && R.on) {
      const mx = (L.pos[0] + R.pos[0]) / 2 - h[0], mz = (L.pos[2] + R.pos[2]) / 2 - h[2];
      if (mx * mx + mz * mz > 0.04) {
        const d2 = wrapAngle(yawOf([mx, 0, mz]) - hy);
        if (Math.abs(d2) < 1.2)
          want = hy + d2 * 0.5;
      }
    }
    let b = this.bodyYaw ?? want;
    const d = wrapAngle(want - b);
    if (Math.abs(d) > 0.08)
      b += (d - Math.sign(d) * 0.08) * 0.15;
    return wrapAngle(b);
  }
  // hero hands, locked onto the gun as in You Can't Hide: the gun hand round the pistol grip (turned back to the controller's angle
  // for the tilted pistol), the support hand round the fore-grip; otherwise each hand follows its controller
  poseHands(c, yaw, gs, os, gun, spec, gh, off, twoHand, pistol = false) {
    if (!c.b.upL)
      return;
    c.grip(gs);
    c.grip(os, [0.7, 0.9, 0.6], 1);
    const r = right(yaw), pole = (s, sg) => add(addScaled(c.b["up" + s].getPositionWorld([0, 0, 0]), r, sg * 0.4), [0, -0.5, 0]);
    if (gun) {
      const gq = gun.getRotationWorld([0, 0, 0, 1]), hq = pistol ? qmul(gq, qaxis([1, 0, 0], -PISTOL.tilt)) : gq;
      c.holdGrip(gs, gun.getPositionWorld([0, 0, 0]), hq, pole(gs, gs === "R" ? 1 : -1));
      if (twoHand) {
        c.holdGrip(os, gunPoint(gun, spec.fore || [0, 0, -0.3]), gq, pole(os, os === "R" ? 1 : -1));
        return;
      }
    } else if (gh)
      c.openHand(gs, gh.pos, gh.quat, pole(gs, gs === "R" ? 1 : -1));
    if (off)
      c.openHand(os, off.pos, off.quat, pole(os, os === "R" ? 1 : -1));
  }
  poseRemotes(dt) {
    for (const r of this.remotes.values()) {
      const P = r.pose;
      if (!P || !P.h)
        continue;
      if (!r.show && this.prefabs.hero && this.mode !== "loading")
        this.needTune = true;
      if (!r.show && this.prefabs.hero && this.mode !== "loading")
        r.show = { c: Object.assign(new Character(this.gfx, this.prefabs.hero, "hero", this.levelRoot), { stretchArms: true }), gun: gunModel(this.gfx, this.prefabs[P.w === "pistol" ? "pistol" : "rifleLo"] || this.prefabs.rifle, P.w === "pistol" ? PISTOL : RIFLE, this.levelRoot), w: P.w };
      if (!r.show)
        continue;
      if ((P.w === "rifle" || P.w === "pistol") && r.show.w !== P.w) {
        r.show.gun.destroy();
        r.show.gun = gunModel(this.gfx, this.prefabs[P.w === "pistol" ? "pistol" : "rifleLo"] || this.prefabs.rifle, P.w === "pistol" ? PISTOL : RIFLE, this.levelRoot);
        r.show.w = P.w;
      }
      const c = r.show.c, head = P.h.slice(0, 3), y = yawOf(norm(((f) => [f[0], 0, f[2]])(qrot(P.h.slice(3, 7), [0, 0, -1]))));
      r.s = r.s ? lerp(r.s, head, Math.min(1, dt * 12)) : head.slice();
      const feetY = P.b[1], down = P.alive === false;
      c.place(addScaled([r.s[0], down ? feetY : feetY - (1.7 - clamp2(r.s[1] - feetY, 0.6, 1.75)), r.s[2]], forward(y), -0.05), y);
      if (down) {
        c.legs(0, false);
        c.die(1);
        setActive(r.show.gun, false);
        continue;
      }
      const armed = P.w === "rifle" || P.w === "pistol";
      c.legs(P.mv ? r.walk = (r.walk || 0) + dt * 7 : 0, !!P.mv);
      setActive(r.show.gun, armed);
      const gs = P.hand || "R", os = gs === "R" ? "L" : "R", gp = gs === "R" ? P.r : P.l, op = os === "R" ? P.r : P.l, gpose = P.g || gp;
      if (armed) {
        r.show.gun.setPositionWorld(gpose.slice(0, 3));
        r.show.gun.setRotationWorld(gpose.slice(3, 7));
      }
      this.poseHands(c, y, gs, os, armed ? r.show.gun : null, P.w === "pistol" ? PISTOL : RIFLE, { pos: gp.slice(0, 3), quat: gp.slice(3, 7) }, { pos: op.slice(0, 3), quat: op.slice(3, 7) }, !!P.th, P.w === "pistol");
    }
  }
  netTick(dt) {
    const N2 = this.net;
    if (!N2.online)
      return;
    this.netT += dt;
    this.snapT += dt;
    if (this.netT > 1 / 15) {
      this.netT = 0;
      const h = this.headWorld(), hq = this.headQuat(), L = this.hand(this.input.L), R = this.hand(this.input.R);
      const moved = this.lastSent ? distXZ(this.lastSent, this.p.body) > 0.02 : false;
      this.lastSent = this.p.body.slice();
      N2.send({ t: "p", b: [...this.p.body.map(r3), r3(this.p.yaw)], h: [...h, ...hq].map(r3), l: [...L.pos, ...L.quat].map(r3), r: [...R.pos, ...R.quat].map(r3), w: this.gunId || "none", g: this.gunId ? [...this.gunObj[this.gunId].getPositionWorld([0, 0, 0]), ...this.gunObj[this.gunId].getRotationWorld([0, 0, 0, 1])].map(r3) : void 0, hand: this.opts.hand, th: this.support && this.gunId === "rifle" ? 1 : 0, alive: this.p.alive, mv: moved ? 1 : 0, mode: this.mode });
    }
    if (N2.isHost && this.mission && this.snapT > 0.1) {
      this.snapT = 0;
      N2.send({ t: "s", s: this.mission.snapshot() });
    }
  }
  hud(dt) {
    const L = this.hand(this.input.L), G = this.guns[this.gunId || "rifle"];
    if (this.input.xr) {
      this.wrist.obj.setPositionWorld(add(L.pos, qrot(L.quat, [0, 0.045, 0.09])));
      this.wrist.obj.setRotationWorld(qmul(L.quat, qaxis([1, 0, 0], -1)));
    } else {
      const q = this.headQuat();
      this.wrist.obj.setPositionWorld(add(this.headWorld(), qrot(q, [-0.2, -0.13, -0.45])));
      this.wrist.obj.setRotationWorld(q);
    }
    const ammo = this.gunId ? `${G.def.name} ${G.hasMag ? G.mag : "--"}${G.chambered ? "+1" : ""} / ${G.reserve} MAGS${G.def.auto ? G.mode === "auto" ? " AUTO" : " SEMI" : ""}${G.locked ? " BOLT BACK" : ""}${this.light ? " LIGHT" : ""}` : "HOLSTERED";
    if (this.mission) {
      const m = this.mission;
      this.wrist.set([`${fmt(Math.max(0, m.time))}  HP ${Math.max(0, Math.round(this.p.hp))}`, `CHARGES ${m.charges.filter((c) => !c.armed).length}/3  HOSTAGES ${m.hostages.filter((h) => h.freed).length}/2`, ammo], { color: this.p.hp < 35 ? "#ff5544" : void 0 });
    } else if (this.drill) {
      const D = this.drill;
      this.wrist.set([D.state === "run" ? `DRILL ${D.hits}/10  ${D.t.toFixed(1)} S` : "DOJO", `BEST ${this.opts.best === null ? "-" : this.opts.best}`, ammo]);
    }
    if (this.msgs.length) {
      const m = this.msgs[0];
      m.t -= dt;
      if (m.t <= 0)
        this.msgs.shift();
      const h = this.headWorld(), y = this.headYaw(), f = forward(y), pos = add(addScaled(h, f, 1.6), [0, 0.32, 0]);
      this.bannerPos = this.bannerPos ? lerp(this.bannerPos, pos, Math.min(1, dt * 4)) : pos;
      this.banner.show(true);
      this.banner.place(this.bannerPos, y);
      this.banner.set([m.text], { center: true });
    } else
      this.banner.show(false);
  }
  say(text) {
    if (this.msgs.length && this.msgs[this.msgs.length - 1].text === text)
      return;
    this.msgs.push({ text, t: 2.8 });
    if (this.msgs.length > 3)
      this.msgs.shift();
  }
};
var r3 = (v) => Math.round(v * 1e3) / 1e3;
var fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// js/components/nah-game.js
var NahGame = class extends Component3 {
  start() {
    const find = (n) => (this.engine.scene.findByName(n, true) || [])[0] || null;
    const rig = { player: this.player || find("Player"), cam: this.nonVrCamera || find("NonVrCamera"), left: this.leftHand || find("LeftHand"), right: this.rightHand || find("RightHand") };
    if (!rig.player) {
      console.error("nah-game: no Player object in the scene");
      return;
    }
    for (const o of [rig.player, rig.cam])
      if (o) {
        for (const c of o.getComponents())
          if (["mouse-look", "wasd-controls", "player-height"].includes(c.type))
            c.active = false;
      }
    this.game = new Game(this.engine, rig);
    if (typeof window !== "undefined")
      window.NAH = this.game;
    this.game.boot().catch((e) => console.error("boot failed", e));
  }
  update(dt) {
    if (this.game) {
      try {
        this.game.tick(Math.min(dt, 0.05));
      } catch (e) {
        if (!this.err) {
          this.err = true;
          console.error(e);
        }
      }
    }
  }
};
__publicField(NahGame, "TypeName", "nah-game");
__publicField(NahGame, "Properties", {
  player: Property.object(),
  // tracking-space root: moved by locomotion, eyes and hands are its children
  nonVrCamera: Property.object(),
  // desktop camera (child of player)
  leftHand: Property.object(),
  rightHand: Property.object()
});

// js/index.js
var Constants = {
  ProjectName: "NinetiesActionHero",
  RuntimeBaseName: "WonderlandRuntime",
  WebXRRequiredFeatures: ["local"],
  WebXROptionalFeatures: ["local", "local-floor", "hand-tracking", "hit-test"]
};
var RuntimeOptions = {
  webgl2: true,
  webgpu: false,
  physx: false,
  loader: true,
  xrFramebufferScaleFactor: 1,
  loadUncompressedImagesAsBitmap: false,
  xrOfferSession: {
    mode: "auto",
    features: Constants.WebXRRequiredFeatures,
    optionalFeatures: Constants.WebXROptionalFeatures
  },
  canvas: "canvas"
};
var engine = await loadRuntime(Constants.RuntimeBaseName, RuntimeOptions);
engine.onSceneLoaded.once(() => {
  const el = document.getElementById("version");
  if (el)
    setTimeout(() => el.remove(), 2e3);
});
function requestSession(mode) {
  engine.requestXRSession(mode, Constants.WebXRRequiredFeatures, Constants.WebXROptionalFeatures).catch((e) => console.error(e));
}
function setupButtonsXR() {
  const vrButton = document.getElementById("vr-button");
  if (vrButton) {
    vrButton.dataset.supported = engine.vrSupported;
    vrButton.addEventListener("click", () => requestSession("immersive-vr"));
  }
  const arButton = document.getElementById("ar-button");
  if (arButton)
    arButton.remove();
}
if (document.readyState === "loading") {
  window.addEventListener("load", setupButtonsXR);
} else {
  setupButtonsXR();
}
engine.registerComponent(NahGame);
try {
  await engine.loadMainScene(`${Constants.ProjectName}.bin`);
} catch (e) {
  console.error(e);
  window.alert(`Failed to load ${Constants.ProjectName}.bin: ${e}`);
}
//# sourceMappingURL=NinetiesActionHero-bundle.js.map
