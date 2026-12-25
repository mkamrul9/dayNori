const nativeModules = new Map<string, unknown>();

/** Provides a native module to code under test; without one it behaves as on iOS. */
export function setMockNativeModule(name: string, module: unknown): void {
  if (module === null) nativeModules.delete(name);
  else nativeModules.set(name, module);
}

export function requireOptionalNativeModule<T>(name: string): T | null {
  return (nativeModules.get(name) as T | undefined) ?? null;
}
