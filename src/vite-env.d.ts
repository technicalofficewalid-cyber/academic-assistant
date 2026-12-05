/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OPENALEX_API_KEY?: string;
  readonly VITE_SEMANTIC_SCHOLAR_API_KEY?: string;
  readonly VITE_CORE_API_KEY?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_PROXY_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
