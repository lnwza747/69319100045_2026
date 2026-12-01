/// <reference types="vite/client" />

declare module '*.sql?raw' {
  const content: string;
  export default content;
}

declare module '../config.js' {
  export const SUPABASE_URL: string;
  export const SUPABASE_ANON_KEY: string;
}
