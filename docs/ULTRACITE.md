# Ultracite Integration

**Ultracite** — строгие правила качества кода, встроенные в Biome для Aurora 2.

## Что включено

### ✅ Активированные правила Ultracite

#### Accessibility (a11y)
- ✅ Обязательный `lang` на `<html>`
- ✅ Валидные ARIA роли и атрибуты
- ✅ Keyboard navigation (`onClick` + `onKeyDown`)
- ✅ Focusable интерактивные элементы
- ⚠️ SVG titles и media captions (warning)

#### Code Quality
- ✅ **Запрещено `forEach`** — используй `for...of`
- ✅ **Запрещено `any`** — строгая типизация (warning)
- ✅ Запрещено `var` — только `const`/`let`
- ✅ Unused imports/variables автоматически удаляются
- ✅ Arrow functions вместо function expressions

#### TypeScript
- ✅ `export type` для типов
- ✅ `import type` для типов
- ✅ `node:` protocol для Node.js модулей
- ✅ Shorthand array syntax (`T[]` вместо `Array<T>`)

#### React/Next.js
- ✅ `key` в итераторах обязателен
- ✅ Exhaustive dependencies в hooks (warning)
- ✅ Fragment shorthand (`<>` вместо `<Fragment>`)
- ✅ Next.js правила (no `<img>`, no `<head>` outside `_document`)

#### Security
- ✅ Запрещено `eval()`
- ✅ Запрещено `debugger`
- ✅ Запрещено `console.log` (warning)
- ⚠️ `dangerouslySetInnerHTML` (warning)

## Команды

```bash
# Проверка кода (без изменений)
pnpm lint:check

# Автоматическое исправление
pnpm lint

# Форматирование
pnpm format

# Проверка форматирования
pnpm format:check

# Полный цикл: lint + format + Next.js ESLint
pnpm lint:fix
```

## Примеры исправлений

### ❌ До Ultracite
```typescript
// forEach запрещён
items.forEach(item => process(item));

// any запрещён
const data: any = fetchData();

// Неиспользуемые импорты
import { unused } from 'lib';

// var запрещён
var count = 0;

// console.log в production
console.log('debug info');
```

### ✅ После Ultracite
```typescript
// for-of вместо forEach
for (const item of items) {
  process(item);
}

// Строгая типизация
const data = await fetchData();

// Только используемые импорты
// (unused удалён)

// const вместо var
const count = 0;

// Логирование через logger
logger.debug('debug info');
```

## Конфигурация

Правила находятся в [biome.jsonc](../biome.jsonc).

### Настройки линтера:
- **Строгость**: Большинство правил — `error`
- **Постепенный переход**: `any`, `console.log` — `warn`
- **Исключения**: `lib/db/migrations`, `node_modules`, `.next`

### Форматтер:
- **Ширина строки**: 80 символов
- **Indent**: 2 пробела
- **Кавычки**: Single для JS, Double для JSX
- **Trailing commas**: Всегда
- **Semicolons**: Всегда

## Интеграция с IDE

### VSCode
Установи расширение: **Biome** (`biomejs.biome`)

Настройки (`.vscode/settings.json`):
```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "biomejs.biome",
  "editor.codeActionsOnSave": {
    "quickfix.biome": "explicit",
    "source.organizeImports.biome": "explicit"
  }
}
```

### Cursor/Claude Code
Правила в `.cursor/rules/ultracite.mdc` автоматически применяются при генерации кода.

## CI/CD

Добавь в pipeline:
```yaml
- name: Lint
  run: pnpm lint:check

- name: Format check
  run: pnpm format:check
```

## FAQ

**Q: Слишком много ошибок, как постепенно внедрять?**
A: Измени `error` → `warn` для конкретных правил в `biome.jsonc`.

**Q: Как отключить правило для конкретного файла?**
A: Используй комментарий:
```typescript
// biome-ignore lint/suspicious/noExplicitAny: Legacy code
const data: any = old();
```

**Q: Как игнорировать папку?**
A: Добавь в `files.ignore` в `biome.jsonc`.

## Ссылки

- [Biome Documentation](https://biomejs.dev/)
- [Ultracite Rules](.cursor/rules/ultracite.mdc)
- [Biome Config](../biome.jsonc)
