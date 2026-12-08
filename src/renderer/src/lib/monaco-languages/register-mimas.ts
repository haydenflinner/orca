import type * as Monaco from 'monaco-editor'
import type { LanguageRegistration } from 'shiki/core'
import { registerTextMateLanguage } from './textmate-language-registration'

type MonacoModule = Pick<typeof Monaco, 'languages'>

export const MIMAS_LANGUAGE_ID = 'mimas'

// Why: stock Monaco themes style none of the grammar's storage/entity/variable.* scopes, so each
// maps to the Monaco token name a VS Code theme would color the same scope by.
function mapMimasTokenScopes(scopes: readonly string[]): string {
  const scope = scopes.at(-1) ?? 'source.mim'
  if (scope.startsWith('constant.numeric.')) {
    return 'number.mimas'
  }
  if (scope.startsWith('constant.character.escape.')) {
    return 'string.escape.mimas'
  }
  if (scope.startsWith('storage.') || scope === 'variable.language.mim') {
    return 'keyword.mimas'
  }
  if (
    scope.startsWith('support.type.') ||
    scope === 'variable.other.type.mim' ||
    scope === 'variable.other.namespace.mim'
  ) {
    return 'type.mimas'
  }
  if (scope.startsWith('entity.name.function.')) {
    return 'function.mimas'
  }
  if (scope.startsWith('variable.constant.')) {
    return 'constant.mimas'
  }
  return scope
}

const mimasLanguageConfiguration: Monaco.languages.LanguageConfiguration = {
  comments: {
    lineComment: '//',
    blockComment: ['/*', '*/']
  },
  brackets: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')']
  ],
  autoClosingPairs: [
    { open: '{', close: '}' },
    { open: '[', close: ']' },
    { open: '(', close: ')' },
    { open: '"', close: '"', notIn: ['string', 'comment'] }
  ]
}

export async function loadMimasTextMateGrammar(): Promise<LanguageRegistration> {
  // Why: vendored TextMate grammar from the Nina repo (mimas/tools/highlighter).
  const grammarModule = await import('./textmate-grammars/mimas.tmLanguage.json')
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: TextMate injects the $self/$base repository entries a registration's type requires; real tokenization tests validate this vendored JSON.
  const grammar = grammarModule.default as unknown as LanguageRegistration
  return { ...grammar, name: MIMAS_LANGUAGE_ID }
}

export function registerMimasLanguage(monaco: MonacoModule): void {
  registerTextMateLanguage(monaco, {
    language: {
      id: MIMAS_LANGUAGE_ID,
      // .lit is the Nina page format; its executable cards are Mimas.
      extensions: ['.mim', '.mimas', '.lit'],
      aliases: ['Mimas', 'mimas', 'Lit', 'lit', 'Nina', 'nina']
    },
    configuration: mimasLanguageConfiguration,
    loadGrammar: loadMimasTextMateGrammar,
    mapTokenScopes: mapMimasTokenScopes
  })
}
