import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

let initialized = false;

export type NullspaceThemeId =
  | 'nullspace-cozy'
  | 'nullspace-obsidian'
  | 'nullspace-void'
  | 'nullspace-hc';

const RICH_SYNTAX_RULES: monaco.editor.ITokenThemeRule[] = [
  // Base text
  { token: '', foreground: 'E4E4E9' },
  { token: 'identifier', foreground: 'E4E4E9' },

  // Comments & docs
  { token: 'comment', foreground: '676B79', fontStyle: 'italic' },
  { token: 'comment.doc', foreground: '7E8496', fontStyle: 'italic' },
  { token: 'comment.line', foreground: '676B79', fontStyle: 'italic' },
  { token: 'comment.block', foreground: '676B79', fontStyle: 'italic' },

  // Keywords & control flow
  { token: 'keyword', foreground: 'C4B5FD', fontStyle: 'medium' },
  { token: 'keyword.control', foreground: 'C4B5FD' },
  { token: 'keyword.flow', foreground: 'C4B5FD' },
  { token: 'keyword.operator', foreground: 'B4A5EE' },
  { token: 'keyword.json', foreground: 'C4B5FD' },
  { token: 'storage', foreground: 'C4B5FD' },
  { token: 'storage.type', foreground: 'C4B5FD' },

  // Functions & methods & macros
  { token: 'function', foreground: '93C5FD' },
  { token: 'entity.name.function', foreground: '93C5FD' },
  { token: 'support.function', foreground: '93C5FD' },
  { token: 'macro', foreground: '7DD3FC' },

  // Types, classes, structs, enums, interfaces
  { token: 'type', foreground: 'FCD38D' },
  { token: 'type.identifier', foreground: 'FCD38D' },
  { token: 'class', foreground: 'FCD38D' },
  { token: 'struct', foreground: 'FCD38D' },
  { token: 'enum', foreground: 'FCD38D' },
  { token: 'interface', foreground: 'FDE68A', fontStyle: 'italic' },
  { token: 'namespace', foreground: 'FDE68A' },

  // Strings & characters
  { token: 'string', foreground: 'A7E3B8' },
  { token: 'string.value.json', foreground: 'A7E3B8' },
  { token: 'string.quote', foreground: '86CFA0' },
  { token: 'string.escape', foreground: 'F9A8D4' },
  { token: 'string.invalid', foreground: 'FCA5A5' },
  { token: 'char', foreground: 'A7E3B8' },

  // JSON / YAML / CSS keys & properties
  { token: 'string.key.json', foreground: '99E2E8' },
  { token: 'key', foreground: '99E2E8' },
  { token: 'property', foreground: '99E2E8' },
  { token: 'attribute.name', foreground: '99E2E8', fontStyle: 'italic' },
  { token: 'attribute.name.css', foreground: '99E2E8' },
  { token: 'attribute.name.html', foreground: '99E2E8' },
  { token: 'attribute.value', foreground: 'A7E3B8' },
  { token: 'attribute.value.css', foreground: 'FDBA94' },
  { token: 'attribute.value.number.css', foreground: 'FDBA94' },
  { token: 'attribute.value.unit.css', foreground: 'C4B5FD' },
  { token: 'attribute.value.hex.css', foreground: 'F9A8D4' },

  // Numbers, booleans, constants, lifetimes
  { token: 'number', foreground: 'FDBA94' },
  { token: 'number.float', foreground: 'FDBA94' },
  { token: 'number.hex', foreground: 'FDBA94' },
  { token: 'number.json', foreground: 'FDBA94' },
  { token: 'constant', foreground: 'FDBA94' },
  { token: 'lifetime', foreground: 'F9A8D4', fontStyle: 'italic' },

  // Tags & HTML/JSX/CSS selectors
  { token: 'tag', foreground: 'F5A3B7' },
  { token: 'tag.css', foreground: 'F5A3B7' },
  { token: 'metatag', foreground: 'F5A3B7' },
  { token: 'metatag.html', foreground: 'F5A3B7' },
  { token: 'metatag.content.html', foreground: 'A7E3B8' },
  { token: 'selector', foreground: 'F5A3B7' },

  // Variables & parameters
  { token: 'variable', foreground: 'E4E4E9' },
  { token: 'variable.predefined', foreground: 'F5A3B7' },
  { token: 'variable.parameter', foreground: 'D4D4DF', fontStyle: 'italic' },

  // Annotations, decorators, attributes (#[...], @...)
  { token: 'annotation', foreground: 'FDE68A' },
  { token: 'meta', foreground: '99E2E8' },
  { token: 'regexp', foreground: 'F9A8D4' },

  // Operators & delimiters
  { token: 'operator', foreground: '9CA3AF' },
  { token: 'delimiter', foreground: '8B90A0' },
  { token: 'delimiter.bracket', foreground: 'B4B8C5' },
  { token: 'delimiter.html', foreground: '7E8394' },
  { token: 'delimiter.xml', foreground: '7E8394' },

  // Markdown
  { token: 'strong', foreground: 'F4F4F6', fontStyle: 'bold' },
  { token: 'emphasis', foreground: 'E4E4E9', fontStyle: 'italic' },
  { token: 'keyword.md', foreground: '93C5FD', fontStyle: 'bold' },
  { token: 'string.link', foreground: '99E2E8' },

  // Semantic highlighting token types (TS/JS AST-level)
  { token: 'method', foreground: '93C5FD' },
  { token: 'parameter', foreground: 'D8D8E4', fontStyle: 'italic' },
  { token: 'typeParameter', foreground: 'FDE68A' },
  { token: 'enumMember', foreground: 'FDBA94' },
  { token: 'variable.readonly', foreground: 'F2F2F7' },
  { token: 'property.readonly', foreground: '99E2E8' },
];

function enhanceRustTokenizer() {
  monaco.languages.setMonarchTokensProvider('rust', {
    defaultToken: '',
    tokenPostfix: '.rust',
    keywords: [
      'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else',
      'enum', 'extern', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match',
      'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'static', 'struct',
      'super', 'trait', 'type', 'union', 'unsafe', 'use', 'where', 'while', 'yield',
    ],
    constants: ['true', 'false', 'Some', 'None', 'Ok', 'Err'],
    typeKeywords: [
      'Self', 'bool', 'char', 'str', 'i8', 'i16', 'i32', 'i64', 'i128', 'isize',
      'u8', 'u16', 'u32', 'u64', 'u128', 'usize', 'f32', 'f64',
      'String', 'Vec', 'Option', 'Result', 'Box', 'Arc', 'Rc', 'Mutex',
      'HashMap', 'HashSet', 'BTreeMap', 'Path', 'PathBuf', 'Pin', 'Future',
    ],
    operators: [
      '=', '>', '<', '!', '~', '?', ':', '==', '<=', '>=', '!=', '&&', '||',
      '+', '-', '*', '/', '&', '|', '^', '%', '<<', '>>', '+=', '-=', '*=',
      '/=', '&=', '|=', '^=', '%=', '<<=', '>>=', '->', '=>', '::', '..', '..=',
    ],
    symbols: /[=><!~?:&|+\-*/^%]+/,
    escapes: /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{2}|u\{[0-9A-Fa-f]{1,6}\})/,
    tokenizer: {
      root: [
        // Attributes #[...] and #![...]
        [/#!?\[/, { token: 'annotation', bracket: '@open', next: '@attribute' }],
        // Macros foo!
        [/[a-zA-Z_]\w*!/, 'macro'],
        // Lifetimes 'a, 'static
        [/'[a-zA-Z_]\w*(?!')/, 'lifetime'],
        // Function call / definition identifier followed by (
        [/[a-z_]\w*(?=\s*\()/, {
          cases: {
            '@keywords': 'keyword',
            '@default': 'function',
          },
        }],
        // PascalCase types
        [/[A-Z]\w*/, {
          cases: {
            '@constants': 'constant',
            '@typeKeywords': 'type.identifier',
            '@default': 'type.identifier',
          },
        }],
        // Identifiers & keywords
        [/[a-z_]\w*/, {
          cases: {
            '@keywords': 'keyword',
            '@constants': 'constant',
            '@typeKeywords': 'type',
            '@default': 'identifier',
          },
        }],
        { include: '@whitespace' },
        // Delimiters & brackets
        [/[{}()[\]]/, '@brackets'],
        [/[<>](?!@symbols)/, '@brackets'],
        [/@symbols/, {
          cases: {
            '@operators': 'operator',
            '@default': '',
          },
        }],
        // Numbers
        [/\d*\.\d+([eE][-+]?\d+)?(f32|f64)?/, 'number.float'],
        [/0[xX][0-9a-fA-F_]+([iu](8|16|32|64|128|size))?/, 'number.hex'],
        [/0[bB][01_]+([iu](8|16|32|64|128|size))?/, 'number'],
        [/0[oO][0-7_]+([iu](8|16|32|64|128|size))?/, 'number'],
        [/\d[\d_]*([iu](8|16|32|64|128|size)|f32|f64)?/, 'number'],
        [/[;,.]/, 'delimiter'],
        // Strings & chars
        [/b?"([^"\\]|\\.)*$/, 'string.invalid'],
        [/b?"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        [/r#*"/, { token: 'string.quote', bracket: '@open', next: '@rawstring' }],
        [/'[^\\']'/, 'char'],
        [/(')(@escapes)(')/, ['char', 'string.escape', 'char']],
      ],
      attribute: [
        [/\]/, { token: 'annotation', bracket: '@close', next: '@pop' }],
        [/[^\]"]+/, 'annotation'],
        [/"[^"]*"/, 'string'],
      ],
      string: [
        [/[^\\"]+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.invalid'],
        [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
      ],
      rawstring: [
        [/[^"]+/, 'string'],
        [/"#*/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
      ],
      comment: [
        [/[^/*]+/, 'comment'],
        [/\/\*/, 'comment', '@push'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],
      whitespace: [
        [/[ \t\r\n]+/, 'white'],
        [/\/\*/, 'comment', '@comment'],
        [/\/\/[!/].*$/, 'comment.doc'],
        [/\/\/.*$/, 'comment'],
      ],
    },
  });
}

export function setupMonaco() {
  if (initialized) return;
  initialized = true;

  self.MonacoEnvironment = {
    getWorker(_: string, label: string) {
      if (label === 'json') return new jsonWorker();
      if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };

  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    allowNonTsExtensions: true,
    moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    noEmit: true,
    esModuleInterop: true,
    jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
    reactNamespace: 'React',
    allowJs: true,
    strict: true,
    typeRoots: ['node_modules/@types'],
  });

  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
  });

  monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    allowNonTsExtensions: true,
    allowJs: true,
    checkJs: false,
  });

  enhanceRustTokenizer();

  // Theme 1 (DEFAULT): Nullspace Cozy — Warm Charcoal Dark + Soft Alabaster White + Cozy Syntax Highlighting
  monaco.editor.defineTheme('nullspace-cozy', {
    base: 'vs-dark',
    inherit: true,
    rules: RICH_SYNTAX_RULES,
    colors: {
      'editor.background': '#121215',
      'editor.foreground': '#E4E4E9',
      'editor.lineHighlightBackground': '#19191F',
      'editor.lineHighlightBorder': '#22222A',
      'editor.selectionBackground': '#3B425880',
      'editor.inactiveSelectionBackground': '#2C314266',
      'editor.selectionHighlightBackground': '#E4E4E914',
      'editor.wordHighlightBackground': '#93C5FD1F',
      'editor.wordHighlightStrongBackground': '#93C5FD30',
      'editor.findMatchBackground': '#FCD38D44',
      'editor.findMatchHighlightBackground': '#FCD38D20',
      'editor.findRangeHighlightBackground': '#FFFFFF0B',
      'editorCursor.foreground': '#E8E8EE',
      'editorCursor.background': '#121215',
      'editorLineNumber.foreground': '#4E505E',
      'editorLineNumber.activeForeground': '#D4D4DC',
      'editorIndentGuide.background1': '#202028',
      'editorIndentGuide.activeBackground1': '#3E3E4C',
      'editorWhitespace.foreground': '#2C2C36',
      'editorGutter.background': '#121215',
      'editorGutter.addedBackground': '#86CFA0',
      'editorGutter.modifiedBackground': '#93C5FD',
      'editorGutter.deletedBackground': '#F5A3B7',
      'editorWidget.background': '#17171C',
      'editorWidget.border': '#2A2A34',
      'editorWidget.foreground': '#E4E4E9',
      'editorSuggestWidget.background': '#16161B',
      'editorSuggestWidget.border': '#2A2A34',
      'editorSuggestWidget.foreground': '#D8D8E0',
      'editorSuggestWidget.selectedBackground': '#262632',
      'editorSuggestWidget.selectedForeground': '#F4F4F7',
      'editorSuggestWidget.highlightForeground': '#93C5FD',
      'editorHoverWidget.background': '#16161B',
      'editorHoverWidget.border': '#2A2A34',
      'editorBracketMatch.background': '#E4E4E918',
      'editorBracketMatch.border': '#93C5FD66',
      'editorBracketHighlight.foreground1': '#D4D4DC',
      'editorBracketHighlight.foreground2': '#93C5FD',
      'editorBracketHighlight.foreground3': '#C4B5FD',
      'editorBracketHighlight.foreground4': '#FCD38D',
      'editorStickyScroll.background': '#15151A',
      'editorStickyScrollHover.background': '#1D1D24',
      'minimap.background': '#121215',
      'minimap.selectionHighlight': '#93C5FD55',
      'scrollbar.shadow': '#0B0B0E',
      'scrollbarSlider.background': '#32323E77',
      'scrollbarSlider.hoverBackground': '#46465699',
      'scrollbarSlider.activeBackground': '#636378BB',
      'diffEditor.insertedTextBackground': '#86CFA020',
      'diffEditor.removedTextBackground': '#F5A3B722',
      'diffEditor.insertedLineBackground': '#86CFA010',
      'diffEditor.removedLineBackground': '#F5A3B712',
      'focusBorder': '#4B4B5C',
      'input.background': '#16161B',
      'input.border': '#2B2B36',
      'input.foreground': '#E6E6EA',
    },
  });

  // Theme 2: Nullspace Obsidian — Deeper Slate + Cozy Syntax Highlighting
  monaco.editor.defineTheme('nullspace-obsidian', {
    base: 'vs-dark',
    inherit: true,
    rules: RICH_SYNTAX_RULES,
    colors: {
      'editor.background': '#0C0C0F',
      'editor.foreground': '#E4E4E9',
      'editor.lineHighlightBackground': '#141419',
      'editor.selectionBackground': '#3B425880',
      'editorCursor.foreground': '#E6E6EC',
      'editorLineNumber.foreground': '#454754',
      'editorLineNumber.activeForeground': '#D4D4DC',
      'editorGutter.background': '#0C0C0F',
      'editorWidget.background': '#131318',
      'editorWidget.border': '#25252E',
      'minimap.background': '#0C0C0F',
    },
  });

  // Theme 3: Nullspace Void — Pitch Black + Rich Cozy Syntax
  monaco.editor.defineTheme('nullspace-void', {
    base: 'vs-dark',
    inherit: true,
    rules: RICH_SYNTAX_RULES,
    colors: {
      'editor.background': '#050507',
      'editor.foreground': '#E4E4E9',
      'editor.lineHighlightBackground': '#0F0F14',
      'editor.selectionBackground': '#3B425888',
      'editorCursor.foreground': '#E8E8EE',
      'editorLineNumber.foreground': '#424452',
      'editorLineNumber.activeForeground': '#D4D4DC',
      'editorGutter.background': '#050507',
      'minimap.background': '#050507',
    },
  });

  // Theme 4: Nullspace High Contrast Monochrome
  monaco.editor.defineTheme('nullspace-hc', {
    base: 'hc-black',
    inherit: true,
    rules: [
      { token: '', foreground: 'FFFFFF', background: '000000' },
      { token: 'comment', foreground: '9CA3AF', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'FFFFFF', fontStyle: 'bold' },
      { token: 'string', foreground: 'D4D4D8' },
      { token: 'number', foreground: 'FFFFFF', fontStyle: 'bold' },
      { token: 'function', foreground: 'FFFFFF', fontStyle: 'bold' },
      { token: 'type', foreground: 'E4E4E7', fontStyle: 'italic' },
    ],
    colors: {
      'editor.background': '#000000',
      'editor.foreground': '#FFFFFF',
      'editor.lineHighlightBorder': '#71717A',
      'editor.selectionBackground': '#FFFFFF45',
      'editorCursor.foreground': '#FFFFFF',
      'editorLineNumber.foreground': '#A1A1AA',
      'editorLineNumber.activeForeground': '#FFFFFF',
      'focusBorder': '#D4D4D8',
    },
  });
}

export function detectLanguageFromPath(filePath: string): string {
  const lower = filePath.toLowerCase();
  const base = lower.split(/[\\/]/).pop() || lower;

  if (base === 'dockerfile') return 'dockerfile';
  if (base === 'makefile') return 'makefile';
  if (base === '.gitignore' || base === '.env' || base.startsWith('.env.')) return 'ini';

  const ext = base.includes('.') ? base.split('.').pop() || '' : '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    mts: 'typescript',
    cts: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    rs: 'rust',
    py: 'python',
    json: 'json',
    jsonc: 'json',
    html: 'html',
    htm: 'html',
    css: 'css',
    scss: 'scss',
    less: 'less',
    md: 'markdown',
    mdx: 'markdown',
    yaml: 'yaml',
    yml: 'yaml',
    toml: 'ini',
    xml: 'xml',
    svg: 'xml',
    sql: 'sql',
    sh: 'shell',
    bash: 'shell',
    zsh: 'shell',
    ps1: 'powershell',
    bat: 'bat',
    cmd: 'bat',
    c: 'c',
    h: 'c',
    cpp: 'cpp',
    cc: 'cpp',
    cxx: 'cpp',
    hpp: 'cpp',
    cs: 'csharp',
    go: 'go',
    java: 'java',
    kt: 'kotlin',
    swift: 'swift',
    rb: 'ruby',
    php: 'php',
    lua: 'lua',
    r: 'r',
    dart: 'dart',
    graphql: 'graphql',
    gql: 'graphql',
    dockerfile: 'dockerfile',
    ini: 'ini',
    conf: 'ini',
    txt: 'plaintext',
    log: 'plaintext',
  };
  return map[ext] || 'plaintext';
}

export function isImageFile(filePath: string): boolean {
  const ext = (filePath.split('.').pop() || '').toLowerCase();
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'svg'].includes(ext);
}

export function isMarkdownFile(filePath: string): boolean {
  const ext = (filePath.split('.').pop() || '').toLowerCase();
  return ['md', 'mdx', 'markdown'].includes(ext);
}
