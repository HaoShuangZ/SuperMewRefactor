declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module '*.css' {}

declare module 'marked' {
  export function marked(src: string): string
  export namespace marked {
    function setOptions(options: any): void
    function parse(src: string): string
  }
}

declare module 'highlight.js' {
  const hljs: {
    getLanguage(name: string): any
    highlight(code: string, options: { language: string }): { value: string }
  }
  export default hljs
}
