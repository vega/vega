import js from '@eslint/js';
import ts from 'typescript-eslint';
import globals from 'globals';

// These are rules required because of legacy code,
// but we probably will want to enable these lints
// in the future.
const legacyRules = {
  'no-useless-assignment': 'off',
  '@typescript-eslint/no-var-requires': 'off',
  '@typescript-eslint/no-this-alias': 'off',
  '@typescript-eslint/no-unused-vars': 'off',
  '@typescript-eslint/no-empty-object-type': 'off',
  '@typescript-eslint/no-unused-expressions': 'off',
  '@typescript-eslint/no-unsafe-function-type': 'off'
};

const rules = {
  'comma-dangle': ['error', 'never'],
  'no-console': 'error',
  'no-cond-assign': 'off',
  'no-fallthrough': ['error', { commentPattern: 'break omitted' }],
  semi: 'error',
  quotes: ['error', 'single', { avoidEscape: true }],
  'prefer-const': 'error',
  'sort-imports': [
    'error',
    {
      ignoreCase: false,
      ignoreDeclarationSort: true
    }
  ],
  ...legacyRules
};

const D3_COLOR_WRAPPERS = [
  'packages/vega-functions/src/functions/luminance.js',
  'packages/vega-geo/src/Heatmap.js'
];

export default [
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node
      }
    },
    rules
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.d.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node
      }
    },
    rules: {
      ...rules,
      '@typescript-eslint/ban-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/ban-ts-comment': 'off'
    }
  },
  // Keep direct d3-color imports in validated color wrappers so spec and data
  // inputs are type-checked before conversion.
  {
    files: ['packages/*/src/**/*.{js,ts}'],
    ignores: D3_COLOR_WRAPPERS,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'd3-color',
              message:
                'Validate color inputs before calling d3-color. See the allowlisted wrappers in eslint.config.js for the pattern, then add your file to that list.'
            }
          ]
        }
      ]
    }
  },
  {
    ignores: [
      'docs/**/*',
      '!docs/data/',
      '!docs/data/prepare/',
      '!docs/data/prepare/*.js',
      '**/build',
      '**/node_modules',
      'packages/vega-typings/tests/dataflow/**.ts'
    ]
  }
];
