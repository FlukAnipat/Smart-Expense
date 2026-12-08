// One name, entered once. The lowercase value is an internal lookup key only.
export const displayName = (name: string) => name.replace(/[ \t\r\n\f\v]+/g, ' ').replace(/^ +| +$/g, '')
export const loginName = (name: string) => displayName(name).toLowerCase()
export const validLoginName = (name: unknown): name is string => typeof name === 'string'
  && displayName(name).length >= 1 && displayName(name).length <= 80 && !/[@\u0000-\u001f\u007f]/.test(displayName(name))
