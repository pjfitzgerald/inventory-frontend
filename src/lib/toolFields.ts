import type { CustomFieldDefinition, Item } from '../services/api';

// The custom fields a photo scan fills in. Their keys follow the app's
// `custom_<snake_case label>` rule, so they behave like any custom field the
// user made by hand (columns, CSV, backup).
export const TOOL_FIELDS: CustomFieldDefinition[] = [
  { key: 'custom_drive', label: 'Drive', type: 'text' },
  { key: 'custom_size', label: 'Size', type: 'text' },
  { key: 'custom_length_mm', label: 'Length (mm)', type: 'number' },
];

export const TOOL_TAG = 'tool';

export function isTool(item: Item): boolean {
  return (item.tags || []).includes(TOOL_TAG);
}

// Custom field definitions live in this browser's localStorage, so tool items
// saved on another device would otherwise show no Drive / Size columns here.
// Returns the definitions to add, if any items use them and they're missing.
export function missingToolFields(items: Item[], defined: CustomFieldDefinition[]): CustomFieldDefinition[] {
  const definedKeys = new Set(defined.map(f => f.key));
  return TOOL_FIELDS.filter(
    field => !definedKeys.has(field.key) && items.some(item => item.custom_fields?.[field.key] !== undefined)
  );
}
