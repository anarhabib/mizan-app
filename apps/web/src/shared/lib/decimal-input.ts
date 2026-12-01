type TextControl = Pick<
  HTMLInputElement,
  "value" | "selectionStart" | "selectionEnd" | "setSelectionRange"
>;

// Azerbaijani and Russian mobile keypads offer a comma as the decimal separator,
// while the shared parsers and the API accept a dot.
export function normalizeDecimalSeparator(input: TextControl) {
  const { value, selectionStart, selectionEnd } = input;
  // Mixed or repeated separators are ambiguous. Leave them for validation.
  if (value.includes(".") || value.split(",").length !== 2) return;
  input.value = value.replace(",", ".");
  // Assigning a value moves the caret to the end.
  input.setSelectionRange(selectionStart, selectionEnd);
}
