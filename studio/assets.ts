// Resolve media relative to the script, leaving inline SVG fragment URLs alone.
const script = typeof document === 'undefined' ? null : document.currentScript as HTMLScriptElement | null
export const assets = script?.src ? new URL('.',script.src).href : ''
