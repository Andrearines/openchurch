import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = path.resolve(process.cwd(), 'src');

type ExportableDeclaration =
  | ts.FunctionDeclaration
  | ts.VariableDeclaration
  | ts.ClassDeclaration
  | ts.EnumDeclaration;

function listSourceFiles(directory: string): string[] {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function parse(fileName: string, sourceText: string): ts.SourceFile {
  const scriptKind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true, scriptKind);
}

function hasUseServerDirective(sourceFile: ts.SourceFile): boolean {
  for (const statement of sourceFile.statements) {
    if (ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression)) {
      if (statement.expression.text === 'use server') return true;
      continue;
    }
    break;
  }
  return false;
}

function modifiersOf(node: ts.Node): readonly ts.ModifierLike[] {
  return ts.canHaveModifiers(node) ? (ts.getModifiers(node) ?? []) : [];
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return modifiersOf(node).some((modifier) => modifier.kind === kind);
}

function unwrapExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function isAsyncFunctionValue(expression: ts.Expression | undefined): boolean {
  if (!expression) return false;
  const value = unwrapExpression(expression);
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) {
    return hasModifier(value, ts.SyntaxKind.AsyncKeyword);
  }
  return false;
}

function findLocalDeclaration(
  sourceFile: ts.SourceFile,
  name: string,
): ExportableDeclaration | null {
  for (const statement of sourceFile.statements) {
    if (
      (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) &&
      statement.name?.text === name
    ) {
      return statement;
    }
    if (ts.isEnumDeclaration(statement) && statement.name.text === name) {
      return statement;
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.name.text === name) {
          return declaration;
        }
      }
    }
  }
  return null;
}

function declarationIsAsync(declaration: ExportableDeclaration | null): boolean {
  if (!declaration) return false;
  if (ts.isFunctionDeclaration(declaration)) {
    return hasModifier(declaration, ts.SyntaxKind.AsyncKeyword);
  }
  if (ts.isVariableDeclaration(declaration)) {
    return isAsyncFunctionValue(declaration.initializer);
  }
  return false;
}

function exportedExpressionIsAsync(
  sourceFile: ts.SourceFile,
  expression: ts.Expression,
): boolean {
  const value = unwrapExpression(expression);
  if (ts.isIdentifier(value)) {
    return declarationIsAsync(findLocalDeclaration(sourceFile, value.text));
  }
  return isAsyncFunctionValue(value);
}

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function collectExportViolations(fileName: string, sourceFile: ts.SourceFile): string[] {
  const violations: string[] = [];
  const report = (node: ts.Node, message: string) => {
    violations.push(`${fileName}:${lineOf(sourceFile, node)}: ${message}`);
  };

  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && hasModifier(statement, ts.SyntaxKind.ExportKeyword)) {
      if (!hasModifier(statement, ts.SyntaxKind.AsyncKeyword)) {
        report(statement, `export function ${statement.name?.text ?? 'default'} no es async`);
      }
      continue;
    }

    if (ts.isVariableStatement(statement) && hasModifier(statement, ts.SyntaxKind.ExportKeyword)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!isAsyncFunctionValue(declaration.initializer)) {
          report(
            declaration,
            `export ${declaration.name.getText(sourceFile)} no es una función async`,
          );
        }
      }
      continue;
    }

    if (
      (ts.isClassDeclaration(statement) ||
        ts.isEnumDeclaration(statement) ||
        ts.isModuleDeclaration(statement)) &&
      hasModifier(statement, ts.SyntaxKind.ExportKeyword)
    ) {
      report(statement, 'export de valor no permitido; solo se permiten funciones async');
      continue;
    }

    if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      if (statement.moduleSpecifier) {
        report(statement, 'reexportación no verificable como función async');
        continue;
      }
      if (!statement.exportClause || !ts.isNamedExports(statement.exportClause)) {
        report(statement, 'exportación no verificable como función async');
        continue;
      }
      for (const element of statement.exportClause.elements) {
        if (element.isTypeOnly) continue;
        const localName = element.propertyName?.text ?? element.name.text;
        if (!declarationIsAsync(findLocalDeclaration(sourceFile, localName))) {
          report(element, `export ${element.name.text} no es una función async`);
        }
      }
      continue;
    }

    if (ts.isExportAssignment(statement) && !statement.isExportEquals) {
      if (!exportedExpressionIsAsync(sourceFile, statement.expression)) {
        report(statement, 'export default no es una función async');
      }
    }
  }

  return violations;
}

function toDisplayPath(fileName: string): string {
  return path.relative(process.cwd(), fileName).split(path.sep).join('/');
}

describe('límites de archivos con directiva use server', () => {
  it('todos los archivos use server de src/ solo exportan funciones async', () => {
    const serverFiles = listSourceFiles(SOURCE_ROOT)
      .map((fileName) => ({
        fileName,
        sourceFile: parse(fileName, fs.readFileSync(fileName, 'utf8')),
      }))
      .filter(({ sourceFile }) => hasUseServerDirective(sourceFile));

    expect(serverFiles.length).toBeGreaterThan(0);

    const violations = serverFiles.flatMap(({ fileName, sourceFile }) =>
      collectExportViolations(toDisplayPath(fileName), sourceFile),
    );
    expect(violations).toEqual([]);
  });

  it('acepta funciones async y exportaciones de solo tipo', () => {
    const sourceFile = parse(
      'fixture.ts',
      `'use server';
export interface AllowedState { error: string | null }
export type AllowedType = string;
export async function ok() {}
export const handler = async () => {};
export default async function main() {}
`,
    );

    expect(hasUseServerDirective(sourceFile)).toBe(true);
    expect(collectExportViolations('fixture.ts', sourceFile)).toEqual([]);
  });

  it('detecta una constante objeto, como INITIAL_SETTINGS_STATE', () => {
    const sourceFile = parse(
      'fixture.ts',
      `'use server';
export const INITIAL_SETTINGS_STATE = { error: null, success: null };
export async function ok() {}
`,
    );

    expect(collectExportViolations('fixture.ts', sourceFile)).toEqual([
      'fixture.ts:2: export INITIAL_SETTINGS_STATE no es una función async',
    ]);
  });

  it('detecta funciones no async, clases, enums y reexportaciones de valor', () => {
    const sourceFile = parse(
      'fixture.ts',
      `'use server';
export function syncHandler() {}
export class Controller {}
export enum Mode { A }
export { other } from './other';
`,
    );

    expect(collectExportViolations('fixture.ts', sourceFile)).toEqual([
      'fixture.ts:2: export function syncHandler no es async',
      'fixture.ts:3: export de valor no permitido; solo se permiten funciones async',
      'fixture.ts:4: export de valor no permitido; solo se permiten funciones async',
      'fixture.ts:5: reexportación no verificable como función async',
    ]);
  });

  it('no considera directiva de archivo una directiva use server dentro de una función', () => {
    const sourceFile = parse(
      'fixture.tsx',
      `export function page() {
  async function save() {
    'use server';
  }
  return save;
}
`,
    );

    expect(hasUseServerDirective(sourceFile)).toBe(false);
  });
});
